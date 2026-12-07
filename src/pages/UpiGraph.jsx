import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ReactFlow, {
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  ReactFlowProvider,
  useReactFlow,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  Search,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Users,
  ArrowLeftRight,
  IndianRupee,
  ShieldAlert,
  Network,
  UserCheck,
  PanelRightOpen,
  PanelRightClose,
  Map as MapIcon,
  Layers,
} from 'lucide-react';
import { getTransactionNetworkBaseData } from '../services/investigationService';
import { setAccountFreezeStatus, toggleReviewFlag } from '../services/storageService';
import { buildTransactionNetworkGraph } from '../utils/networkGraphBuilder';
import { formatInrExact, formatCompactInr } from '../utils/networkLayout';
import { CustomerNode, MerchantNode } from '../components/network/NetworkNodes';
import { TransactionEdge } from '../components/network/TransactionEdge';
import InvestigationPanel from '../components/network/InvestigationPanel';
import TransactionDetailModal from '../components/network/TransactionDetailModal';
import BottomSheet from '../components/ui/BottomSheet';
import MobileFilterSheet from '../components/ui/MobileFilterSheet';
import useViewport from '../hooks/useViewport';
import '../styles/transactionNetwork.css';

const NETWORK_NODE_TYPES = {
  customerNode: CustomerNode,
  merchantNode: MerchantNode,
};

const NETWORK_EDGE_TYPES = {
  transactionEdge: TransactionEdge,
};

const DEFAULT_FILTERS = {
  searchQuery: '',
  riskLevel: 'ALL',
  onlySuspicious: false,
  direction: 'ALL',
  minAmount: '',
  maxAmount: '',
  dateFrom: '',
  dateTo: '',
};

function TransactionNetworkInner() {
  const navigate = useNavigate();
  const { isMobile } = useViewport();
  const [searchParams, setSearchParams] = useSearchParams();
  const { zoomIn, zoomOut, fitView } = useReactFlow();

  const [baseData, setBaseData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Core workspace state
  const [viewMode, setViewMode] = useState('customer'); // 'customer' | 'suspicious' | 'full'
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [expandedNodeIds, setExpandedNodeIds] = useState([]);
  const [fullNetworkClusterMode, setFullNetworkClusterMode] = useState('all'); // 'top_risk' | 'all'
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  // Selection & UI state (keep details sheet closed and minimap hidden by default on mobile)
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [panelOpen, setPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showMinimap, setShowMinimap] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [modalTransaction, setModalTransaction] = useState(null);
  const [actionBanner, setActionBanner] = useState('');
  const [layoutVersion, setLayoutVersion] = useState(0);

  const searchContainerRef = useRef(null);
  const [rfNodes, setRfNodes, onNodesChange] = useNodesState([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState([]);

  // Load centralized dataset + fraud analysis
  const refreshBaseData = useCallback(async (isInitial = false) => {
    try {
      const data = await getTransactionNetworkBaseData();
      setBaseData(data);
      setLoadError('');

      if (isInitial) {
        const focusParam = (searchParams.get('focus') || '').trim();
        if (focusParam) {
          const qLower = focusParam.toLowerCase();
          const matchedCust = data.allCustomerOptions.find(
            (c) =>
              c.customer_uuid.toLowerCase() === qLower ||
              c.upi_id.toLowerCase() === qLower ||
              c.full_name.toLowerCase().includes(qLower)
          );
          if (matchedCust) {
            setSelectedCustomerId(matchedCust.customer_uuid);
            setSelectedNodeId(`c_${matchedCust.customer_uuid}`);
            setViewMode('customer');
          } else {
            setSelectedCustomerId(data.defaultCustomerId);
            setFilters((prev) => ({ ...prev, searchQuery: focusParam }));
            setViewMode('full');
          }
        } else {
          setSelectedCustomerId(data.defaultCustomerId);
          setSelectedNodeId(data.defaultCustomerId ? `c_${data.defaultCustomerId}` : null);
        }
      }
    } catch (err) {
      console.error('Failed to load Transaction Network dataset:', err);
      setLoadError('Unable to load synthetic transaction dataset.');
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    refreshBaseData(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close fullscreen on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (modalTransaction) setModalTransaction(null);
        else if (isFullscreen) setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, modalTransaction]);

  // Build graph deterministically whenever inputs change
  const graphResult = useMemo(() => {
    return buildTransactionNetworkGraph(baseData, {
      viewMode,
      selectedCustomerId,
      expandedNodeIds,
      fullNetworkClusterMode,
      filters,
    });
  }, [baseData, viewMode, selectedCustomerId, expandedNodeIds, fullNetworkClusterMode, filters]);

  // Selection handler for edges (also passed into edge data for label clicks)
  const handleSelectEdge = useCallback((edgeId) => {
    setSelectedEdgeId(edgeId);
    setSelectedNodeId(null);
    setPanelOpen(true);
  }, []);

  // Compute connected highlight / dim sets
  const { highlightedNodeIds, highlightedEdgeIds, hasSelection } = useMemo(() => {
    if (selectedNodeId) {
      const nodeExists = graphResult.nodes.some((n) => n.id === selectedNodeId);
      if (nodeExists) {
        const hNodes = new Set([selectedNodeId]);
        const hEdges = new Set();
        for (const e of graphResult.edges) {
          if (e.source === selectedNodeId || e.target === selectedNodeId) {
            hEdges.add(e.id);
            hNodes.add(e.source);
            hNodes.add(e.target);
          }
        }
        return { highlightedNodeIds: hNodes, highlightedEdgeIds: hEdges, hasSelection: true };
      }
    }
    if (selectedEdgeId) {
      const edge = graphResult.edges.find((e) => e.id === selectedEdgeId);
      if (edge) {
        return {
          highlightedNodeIds: new Set([edge.source, edge.target]),
          highlightedEdgeIds: new Set([edge.id]),
          hasSelection: true,
        };
      }
    }
    return { highlightedNodeIds: new Set(), highlightedEdgeIds: new Set(), hasSelection: false };
  }, [graphResult.nodes, graphResult.edges, selectedNodeId, selectedEdgeId]);

  // Sync built graph layout into ReactFlow state ONLY when topology or layoutVersion changes
  // (preserves manual node dragging when only selection changes)
  useEffect(() => {
    setRfNodes(graphResult.nodes);
    setRfEdges(graphResult.edges);
  }, [graphResult.nodes, graphResult.edges, layoutVersion, setRfNodes, setRfEdges]);

  // Apply highlight / dim styling to current rfNodes & rfEdges without resetting positions
  const styledNodes = useMemo(() => {
    return rfNodes.map((n) => ({
      ...n,
      selected: n.id === selectedNodeId,
      data: {
        ...n.data,
        highlighted: hasSelection && highlightedNodeIds.has(n.id),
        dimmed: hasSelection && !highlightedNodeIds.has(n.id),
      },
    }));
  }, [rfNodes, selectedNodeId, hasSelection, highlightedNodeIds]);

  const styledEdges = useMemo(() => {
    return rfEdges.map((e) => ({
      ...e,
      selected: e.id === selectedEdgeId,
      data: {
        ...e.data,
        isSelected: e.id === selectedEdgeId,
        dimmed: hasSelection && !highlightedEdgeIds.has(e.id),
        onSelectEdge: handleSelectEdge,
      },
    }));
  }, [rfEdges, selectedEdgeId, hasSelection, highlightedEdgeIds, handleSelectEdge]);

  // Auto-fit viewport on meaningful graph changes only (mode, customer, filters, expand, layout reset)
  const graphTopologyKey = useMemo(() => {
    const nodeIds = graphResult.nodes.map((n) => n.id).join(',');
    return `${viewMode}|${selectedCustomerId}|${fullNetworkClusterMode}|${layoutVersion}|${nodeIds}`;
  }, [viewMode, selectedCustomerId, fullNetworkClusterMode, layoutVersion, graphResult.nodes]);

  useEffect(() => {
    if (graphResult.nodes.length === 0) return;
    const timer = setTimeout(() => {
      fitView({ duration: 380, padding: 0.16, maxZoom: 1.15 });
    }, 90);
    return () => clearTimeout(timer);
  }, [graphTopologyKey, graphResult.nodes.length, fitView]);

  // Live search suggestions across customers, merchants, UPIs, and transaction IDs
  const searchSuggestions = useMemo(() => {
    if (!baseData) return [];
    const q = filters.searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];

    const results = [];
    for (const c of baseData.allCustomerOptions) {
      if (
        c.full_name.toLowerCase().includes(q) ||
        c.customer_uuid.toLowerCase().includes(q) ||
        c.upi_id.toLowerCase().includes(q)
      ) {
        results.push({
          kind: 'customer',
          id: c.customer_uuid,
          label: c.full_name,
          sub: `${c.customer_uuid} · ${c.upi_id}`,
          badge: c.risk_level,
        });
      }
      if (results.length >= 5) break;
    }

    for (const m of baseData.dataset.merchants) {
      if (
        m.merchant_name.toLowerCase().includes(q) ||
        m.merchant_uuid.toLowerCase().includes(q) ||
        (m.merchant_upi_id || '').toLowerCase().includes(q)
      ) {
        results.push({
          kind: 'merchant',
          id: m.merchant_uuid,
          label: m.merchant_name,
          sub: `${m.merchant_uuid} · ${m.merchant_upi_id}`,
          badge: 'MERCHANT',
        });
      }
      if (results.length >= 9) break;
    }

    for (const t of baseData.analysis.all_enriched_transactions) {
      if (
        t.transaction_uuid.toLowerCase().includes(q) ||
        (t.upi_reference_id || '').toLowerCase().includes(q)
      ) {
        results.push({
          kind: 'transaction',
          id: t.transaction_uuid,
          customerId: t.customer_uuid,
          label: `${t.transaction_uuid} (${formatInrExact(t.transaction_amount)})`,
          sub: `${t.customer_name} → ${t.merchant_name}`,
          badge: t.is_flagged ? t.severity : 'NORMAL',
        });
      }
      if (results.length >= 12) break;
    }

    return results;
  }, [baseData, filters.searchQuery]);

  // Active filter counter
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.riskLevel !== 'ALL') count++;
    if (filters.onlySuspicious) count++;
    if (filters.direction !== 'ALL') count++;
    if (filters.minAmount !== '') count++;
    if (filters.maxAmount !== '') count++;
    if (filters.dateFrom) count++;
    if (filters.dateTo) count++;
    if (filters.searchQuery.trim()) count++;
    return count;
  }, [filters]);

  // Event handlers
  const handleModeChange = (nextMode) => {
    setViewMode(nextMode);
    setExpandedNodeIds([]);
    if (nextMode === 'customer' && selectedCustomerId) {
      setSelectedNodeId(`c_${selectedCustomerId}`);
      setSelectedEdgeId(null);
    } else {
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    }
  };

  const handleCustomerSelect = (custId) => {
    setSelectedCustomerId(custId);
    setExpandedNodeIds([]);
    setSelectedNodeId(custId ? `c_${custId}` : null);
    setSelectedEdgeId(null);
    if (viewMode !== 'customer') {
      setViewMode('customer');
    }
    if (!isMobile) {
      setPanelOpen(true);
    }
  };

  const handleSuggestionClick = (item) => {
    setShowSearchDropdown(false);
    if (item.kind === 'customer') {
      setFilters((prev) => ({ ...prev, searchQuery: '' }));
      setSelectedCustomerId(item.id);
      setExpandedNodeIds([]);
      setViewMode('customer');
      setSelectedNodeId(`c_${item.id}`);
      setSelectedEdgeId(null);
      setPanelOpen(true);
    } else if (item.kind === 'merchant') {
      setFilters((prev) => ({ ...prev, searchQuery: item.label }));
      setViewMode('full');
      setSelectedNodeId(`m_${item.id}`);
      setSelectedEdgeId(null);
      setPanelOpen(true);
    } else if (item.kind === 'transaction') {
      setFilters((prev) => ({ ...prev, searchQuery: item.id }));
      setViewMode('full');
      setSelectedNodeId(null);
      setPanelOpen(true);
    }
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setExpandedNodeIds([]);
    setSearchParams({});
    if (viewMode === 'customer' && baseData?.defaultCustomerId && !selectedCustomerId) {
      setSelectedCustomerId(baseData.defaultCustomerId);
    }
  };

  const handleResetLayout = () => {
    setLayoutVersion((v) => v + 1);
  };

  const handleExpandNode = (nodeId) => {
    setExpandedNodeIds((prev) => (prev.includes(nodeId) ? prev : [...prev, nodeId]));
  };

  const handleNodeClick = useCallback((_event, node) => {
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    setPanelOpen(true);
  }, []);

  const handleEdgeClick = useCallback((_event, edge) => {
    setSelectedEdgeId(edge.id);
    setSelectedNodeId(null);
    setPanelOpen(true);
  }, []);

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, []);

  const handleFreezeToggle = (node) => {
    if (!node || node.data.entityType !== 'customer') return;
    const isFrozen = node.data.controls?.account_status === 'FROZEN';
    const nextStatus = isFrozen ? 'ACTIVE' : 'FROZEN';
    setAccountFreezeStatus(
      node.data.entityId,
      node.data.name,
      nextStatus,
      'Local demonstration action from Transaction Network'
    );
    setActionBanner(`Demo Action: Account ${nextStatus.toLowerCase()} for ${node.data.name}`);
    setTimeout(() => setActionBanner(''), 3200);
    refreshBaseData(false);
  };

  const handleReviewToggle = (node) => {
    if (!node || node.data.entityType !== 'customer') return;
    const updated = toggleReviewFlag(node.data.entityId, node.data.name);
    setActionBanner(
      updated.flagged_for_review
        ? `Flagged ${node.data.name} for manual review (saved locally)`
        : `Cleared manual review flag for ${node.data.name}`
    );
    setTimeout(() => setActionBanner(''), 3200);
    refreshBaseData(false);
  };

  const selectedNodeObj = useMemo(
    () => styledNodes.find((n) => n.id === selectedNodeId) || null,
    [styledNodes, selectedNodeId]
  );

  const selectedEdgeObj = useMemo(
    () => styledEdges.find((e) => e.id === selectedEdgeId) || null,
    [styledEdges, selectedEdgeId]
  );

  const { kpis, meta } = graphResult;
  const flaggedPct =
    kpis.totalTransactions > 0
      ? Math.round((kpis.flaggedTransactions / kpis.totalTransactions) * 100)
      : 0;

  return (
    <div className={`tn-workspace ${isFullscreen ? 'tn-fullscreen' : ''} ${isMobile ? 'is-mobile-tn' : ''}`}>
      {/* Top Page Heading & Mode Switcher */}
      {isMobile ? (
        <div className="tn-mobile-top">
          <div className="tn-mode-switcher tn-mobile-mode-switcher" role="tablist" aria-label="Graph view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'customer'}
              className={`tn-mode-btn ${viewMode === 'customer' ? 'active' : ''}`}
              onClick={() => handleModeChange('customer')}
            >
              <UserCheck size={14} /> Customer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'suspicious'}
              className={`tn-mode-btn ${viewMode === 'suspicious' ? 'active' : ''}`}
              onClick={() => handleModeChange('suspicious')}
            >
              <ShieldAlert size={14} /> Suspicious
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'full'}
              className={`tn-mode-btn ${viewMode === 'full' ? 'active' : ''}`}
              onClick={() => handleModeChange('full')}
            >
              <Network size={14} /> Full
            </button>
          </div>

          <div className="tn-mobile-controls-row">
            <select
              aria-label="Select customer"
              className="tn-select tn-mobile-cust-select"
              value={selectedCustomerId}
              onChange={(e) => handleCustomerSelect(e.target.value)}
            >
              {(baseData?.allCustomerOptions || []).map((c) => (
                <option key={c.customer_uuid} value={c.customer_uuid}>
                  {c.full_name} ({c.risk_level})
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`ct-mobile-filter-btn ${activeFilterCount > 0 ? 'has-active' : ''}`}
              onClick={() => setShowFiltersDrawer(true)}
              aria-label="Open network filters"
            >
              <SlidersHorizontal size={16} />
              {activeFilterCount > 0 && (
                <span className="ct-filter-badge-count">{activeFilterCount}</span>
              )}
            </button>

            <button
              type="button"
              className="ct-mobile-filter-btn"
              onClick={() => setPanelOpen(true)}
              aria-label="Open network inspector"
            >
              <PanelRightOpen size={16} />
            </button>
          </div>

          <div className="tn-mobile-mini-stats" aria-label="Network summary">
            <span>
              <strong>{kpis.connectedEntities}</strong> entities
            </span>
            <span>·</span>
            <span>
              <strong>{kpis.totalTransactions}</strong> txns
            </span>
            <span>·</span>
            <span>
              <strong>{formatCompactInr(kpis.totalValue)}</strong>
            </span>
            <span>·</span>
            <span style={{ color: kpis.flaggedTransactions > 0 ? 'var(--color-fraud-red)' : 'var(--color-success-text)' }}>
              <strong>{kpis.flaggedTransactions}</strong> flagged
            </span>
          </div>
        </div>
      ) : (
        <>
          <div className="tn-header">
            <div className="tn-header-left">
              <div className="tn-title-row">
                <h1 className="tn-heading">Transaction Network Intelligence</h1>
                <span className="tn-demo-pill">Synthetic Data Demo</span>
              </div>
              <p className="tn-subtitle">
                Explore transaction relationships, money movement and suspicious financial activity.
              </p>
            </div>

            <div className="tn-mode-switcher" role="tablist" aria-label="Graph view mode">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'customer'}
                className={`tn-mode-btn ${viewMode === 'customer' ? 'active' : ''}`}
                onClick={() => handleModeChange('customer')}
              >
                <UserCheck size={14} /> Customer Network
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'suspicious'}
                className={`tn-mode-btn ${viewMode === 'suspicious' ? 'active' : ''}`}
                onClick={() => handleModeChange('suspicious')}
              >
                <ShieldAlert size={14} /> Suspicious Network
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'full'}
                className={`tn-mode-btn ${viewMode === 'full' ? 'active' : ''}`}
                onClick={() => handleModeChange('full')}
              >
                <Network size={14} /> Full Network
              </button>
            </div>
          </div>

          {/* Dynamic Network Summary KPI Cards */}
          <div className="tn-kpi-strip">
            <div className="tn-kpi-card">
              <div>
                <div className="tn-kpi-label">Connected Entities</div>
                <div className="tn-kpi-value">{kpis.connectedEntities}</div>
                <div className="tn-kpi-sub">
                  {kpis.customerCount} customers · {kpis.merchantCount} merchants
                </div>
              </div>
              <div className="tn-kpi-icon">
                <Users size={17} />
              </div>
            </div>

            <div className="tn-kpi-card">
              <div>
                <div className="tn-kpi-label">Total Transactions</div>
                <div className="tn-kpi-value">{kpis.totalTransactions}</div>
                <div className="tn-kpi-sub">
                  Across {kpis.aggregatedEdgeCount} directed{' '}
                  {kpis.aggregatedEdgeCount === 1 ? 'flow' : 'flows'}
                </div>
              </div>
              <div className="tn-kpi-icon">
                <ArrowLeftRight size={17} />
              </div>
            </div>

            <div className="tn-kpi-card">
              <div>
                <div className="tn-kpi-label">Total Transaction Value</div>
                <div className="tn-kpi-value" title={formatInrExact(kpis.totalValue)}>
                  {formatInrExact(kpis.totalValue)}
                </div>
                <div className="tn-kpi-sub">{formatCompactInr(kpis.totalValue)} visible volume</div>
              </div>
              <div className="tn-kpi-icon">
                <IndianRupee size={17} />
              </div>
            </div>

            <div className={`tn-kpi-card ${kpis.flaggedTransactions > 0 ? 'is-alert' : ''}`}>
              <div>
                <div className="tn-kpi-label">Flagged Transactions</div>
                <div className={`tn-kpi-value ${kpis.flaggedTransactions > 0 ? 'is-red' : ''}`}>
                  {kpis.flaggedTransactions}
                </div>
                <div className="tn-kpi-sub">
                  {flaggedPct}% of visible transactions flagged
                </div>
              </div>
              <div className="tn-kpi-icon">
                <ShieldAlert size={17} />
              </div>
            </div>
          </div>

          {/* Search & Filters Toolbar */}
          <div className="tn-toolbar">
        <div className="tn-toolbar-row">
          {/* Customer Selector */}
          <select
            aria-label="Select customer"
            className="tn-select"
            style={{ minWidth: 225, maxWidth: 270 }}
            value={selectedCustomerId}
            onChange={(e) => handleCustomerSelect(e.target.value)}
            title="Select customer to focus in Customer Network view"
          >
            {(baseData?.allCustomerOptions || []).map((c) => (
              <option key={c.customer_uuid} value={c.customer_uuid}>
                {c.full_name} ({c.risk_level} · {c.txn_count} txns)
              </option>
            ))}
          </select>

          {/* Unified Search Input with Quick Jump */}
          <div className="tn-search-wrap" ref={searchContainerRef}>
            <Search size={15} className="tn-search-icon" />
            <input
              type="text"
              className="tn-input"
              placeholder="Search customer, merchant, UPI ID, or transaction ID..."
              value={filters.searchQuery}
              onFocus={() => setShowSearchDropdown(true)}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, searchQuery: e.target.value }));
                setShowSearchDropdown(true);
              }}
            />
            {filters.searchQuery && (
              <button
                type="button"
                className="tn-search-clear"
                onClick={() => setFilters((prev) => ({ ...prev, searchQuery: '' }))}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}

            {showSearchDropdown && searchSuggestions.length > 0 && (
              <div className="tn-search-dropdown">
                {searchSuggestions.map((item) => (
                  <button
                    type="button"
                    key={`${item.kind}-${item.id}`}
                    className="tn-search-suggestion"
                    onClick={() => handleSuggestionClick(item)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: '#0F172A' }}>{item.label}</div>
                      <div className="tn-mono-xs">{item.sub}</div>
                    </div>
                    <span
                      className={`tn-badge ${
                        item.badge === 'CRITICAL'
                          ? 'tn-badge-critical'
                          : item.badge === 'HIGH'
                            ? 'tn-badge-high'
                            : item.badge === 'MEDIUM'
                              ? 'tn-badge-medium'
                              : 'tn-badge-normal'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Suspicious Only Toggle */}
          <label className={`tn-checkbox-pill ${filters.onlySuspicious ? 'is-checked' : ''}`}>
            <input
              type="checkbox"
              checked={filters.onlySuspicious}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, onlySuspicious: e.target.checked }))
              }
            />
            Suspicious Only
          </label>

          {/* Toggle Advanced Filters */}
          <button
            type="button"
            className={`tn-filter-toggle-btn ${showFiltersDrawer || activeFilterCount > 0 ? 'active' : ''}`}
            onClick={() => setShowFiltersDrawer((v) => !v)}
          >
            <SlidersHorizontal size={14} />
            Filters
            {activeFilterCount > 0 && (
              <span className="tn-filter-count-dot">{activeFilterCount}</span>
            )}
          </button>

          {/* Reset Filters */}
          <button
            type="button"
            className="tn-btn-secondary"
            onClick={handleResetFilters}
            title="Clear all active filters"
          >
            <RotateCcw size={13} /> Reset Filters
          </button>

          {/* Toggle Details Panel */}
          <button
            type="button"
            className="tn-btn-secondary"
            onClick={() => setPanelOpen((v) => !v)}
            title={panelOpen ? 'Collapse details panel' : 'Open details panel'}
          >
            {panelOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
            {panelOpen ? 'Hide Panel' : 'Details'}
          </button>
        </div>

        {/* Collapsible Filter Controls Row */}
        {showFiltersDrawer && (
          <div className="tn-filter-drawer">
            <div className="tn-filter-group">
              <label htmlFor="tn-risk-filter">Risk Level</label>
              <select
                id="tn-risk-filter"
                className="tn-select tn-select-sm"
                value={filters.riskLevel}
                onChange={(e) => setFilters((prev) => ({ ...prev, riskLevel: e.target.value }))}
              >
                <option value="ALL">All Risk Levels</option>
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low / Normal</option>
              </select>
            </div>

            <div className="tn-filter-group">
              <label htmlFor="tn-dir-filter">Direction</label>
              <select
                id="tn-dir-filter"
                className="tn-select tn-select-sm"
                value={filters.direction}
                onChange={(e) => setFilters((prev) => ({ ...prev, direction: e.target.value }))}
              >
                <option value="ALL">All Directions</option>
                <option value="DEBIT">Outgoing (DEBIT)</option>
                <option value="CREDIT">Incoming (CREDIT)</option>
              </select>
            </div>

            <div className="tn-filter-group">
              <label htmlFor="tn-min-amt">Min Amount (₹)</label>
              <input
                id="tn-min-amt"
                type="number"
                min="0"
                placeholder="0"
                className="tn-input-plain"
                style={{ width: 112 }}
                value={filters.minAmount}
                onChange={(e) => setFilters((prev) => ({ ...prev, minAmount: e.target.value }))}
              />
            </div>

            <div className="tn-filter-group">
              <label htmlFor="tn-max-amt">Max Amount (₹)</label>
              <input
                id="tn-max-amt"
                type="number"
                min="0"
                placeholder="Any"
                className="tn-input-plain"
                style={{ width: 112 }}
                value={filters.maxAmount}
                onChange={(e) => setFilters((prev) => ({ ...prev, maxAmount: e.target.value }))}
              />
            </div>

            <div className="tn-filter-group">
              <label htmlFor="tn-date-from">Date From</label>
              <input
                id="tn-date-from"
                type="date"
                className="tn-input-plain"
                value={filters.dateFrom}
                min={baseData?.dateBounds?.minDate || undefined}
                max={baseData?.dateBounds?.maxDate || undefined}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
              />
            </div>

            <div className="tn-filter-group">
              <label htmlFor="tn-date-to">Date To</label>
              <input
                id="tn-date-to"
                type="date"
                className="tn-input-plain"
                value={filters.dateTo}
                min={baseData?.dateBounds?.minDate || undefined}
                max={baseData?.dateBounds?.maxDate || undefined}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
              />
            </div>
          </div>
        )}
      </div>
        </>
      )}

      {/* Main Split Body: Graph Canvas + Collapsible Investigation Panel */}
      <div className="tn-body">
        <div className="tn-canvas-wrap">
          {/* Compact Floating Legend */}
          <div className="tn-legend" aria-label="Graph legend">
            <span className="tn-legend-item">
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  border: '2px solid #142B45',
                  background: '#E6EFFA',
                  display: 'inline-block',
                }}
              />
              Customer
            </span>
            <span className="tn-legend-item">
              <span
                style={{
                  width: 12,
                  height: 10,
                  borderRadius: 3,
                  border: '1.5px solid #294661',
                  borderLeft: '3.5px solid #294661',
                  background: '#FFFFFF',
                  display: 'inline-block',
                }}
              />
              Merchant
            </span>
            <span className="tn-legend-item">
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: '#B42318',
                  display: 'inline-block',
                }}
              />
              Suspicious Entity
            </span>
            <span className="tn-legend-item">
              <span
                style={{
                  width: 18,
                  height: 2.5,
                  background: '#64748B',
                  display: 'inline-block',
                  borderRadius: 2,
                }}
              />
              Normal Flow
            </span>
            <span className="tn-legend-item">
              <span
                style={{
                  width: 18,
                  height: 3,
                  background: '#B42318',
                  display: 'inline-block',
                  borderRadius: 2,
                }}
              />
              Suspicious Flow
            </span>
          </div>

          {/* Floating Graph Interaction Controls */}
          <div className="tn-canvas-controls" aria-label="Graph controls">
            <button
              type="button"
              className="tn-ctrl-btn"
              onClick={() => zoomIn({ duration: 200 })}
              title="Zoom In"
            >
              <ZoomIn size={15} />
            </button>
            <button
              type="button"
              className="tn-ctrl-btn"
              onClick={() => zoomOut({ duration: 200 })}
              title="Zoom Out"
            >
              <ZoomOut size={15} />
            </button>
            <button
              type="button"
              className="tn-ctrl-btn"
              onClick={() => fitView({ duration: 320, padding: 0.16, maxZoom: 1.15 })}
              title="Fit Graph to View"
            >
              <Scan size={15} />
            </button>
            <button
              type="button"
              className="tn-ctrl-btn"
              onClick={handleResetLayout}
              title="Reset Graph Layout"
            >
              <RotateCcw size={14} />
            </button>

            <div className="tn-ctrl-sep" />

            <button
              type="button"
              className={`tn-ctrl-btn ${showMinimap ? 'active' : ''}`}
              onClick={() => setShowMinimap((v) => !v)}
              title="Toggle Minimap"
            >
              <MapIcon size={14} />
            </button>
            <button
              type="button"
              className={`tn-ctrl-btn ${isFullscreen ? 'active' : ''}`}
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? 'Exit Full-Screen' : 'Full-Screen Graph Mode'}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>

          {/* Full Network Progressive Density Control */}
          {viewMode === 'full' && styledNodes.length > 0 && (
            <div className="tn-progressive-pill">
              <Layers size={14} style={{ color: '#142B45' }} />
              <span>
                {fullNetworkClusterMode === 'top_risk'
                  ? `Showing risk-linked clusters (${meta.hiddenNodeCount} low-risk entities hidden)`
                  : `Showing all ${styledNodes.length} entities across the network`}
              </span>
              <button
                type="button"
                className="tn-btn-outline-sm"
                style={{ height: 26, fontSize: 11 }}
                onClick={() =>
                  setFullNetworkClusterMode((m) => (m === 'all' ? 'top_risk' : 'all'))
                }
              >
                {fullNetworkClusterMode === 'all' ? 'Focus Risk Clusters' : 'Show All Entities'}
              </button>
            </div>
          )}

          {/* Canvas States */}
          {loading ? (
            <div className="tn-empty-state">
              <div style={{ fontWeight: 600, color: '#334155' }}>
                Loading synthetic transaction network...
              </div>
            </div>
          ) : loadError ? (
            <div className="tn-empty-state">
              <div className="tn-empty-icon">
                <ShieldAlert size={24} />
              </div>
              <h3 style={{ margin: 0, fontSize: 16, color: '#0F172A' }}>{loadError}</h3>
            </div>
          ) : styledNodes.length === 0 ? (
            <div className="tn-empty-state">
              <div className="tn-empty-icon">
                <Network size={24} />
              </div>
              <h3 style={{ margin: 0, fontSize: 16, color: '#0F172A' }}>
                No transactions match the current filters
              </h3>
              <p style={{ maxWidth: 400, fontSize: 13, color: '#64748B', margin: 0 }}>
                Try broadening the amount range, date window, risk severity, or switching to
                another network view mode.
              </p>
              <button
                type="button"
                className="tn-btn-primary"
                style={{ marginTop: 6 }}
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} /> Reset Filters
              </button>
            </div>
          ) : (
            <ReactFlow
              nodes={styledNodes}
              edges={styledEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={handleNodeClick}
              onEdgeClick={handleEdgeClick}
              onPaneClick={handlePaneClick}
              nodeTypes={NETWORK_NODE_TYPES}
              edgeTypes={NETWORK_EDGE_TYPES}
              minZoom={0.2}
              maxZoom={2.2}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#CBD5E1" gap={24} size={1.2} />
              {showMinimap && (
                <MiniMap
                  pannable
                  zoomable
                  nodeStrokeWidth={2}
                  nodeColor={(n) =>
                    n.data?.flagged
                      ? '#B42318'
                      : n.data?.entityType === 'merchant'
                        ? '#294661'
                        : '#142B45'
                  }
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                  }}
                />
              )}
            </ReactFlow>
          )}
        </div>

        {/* Collapsible Right Investigation Details Panel (Desktop) or Bottom Sheet (Mobile) */}
        {isMobile ? (
          <BottomSheet
            open={panelOpen}
            onClose={() => setPanelOpen(false)}
            ariaLabel="Network entity or transaction details"
            fullHeight
          >
            <div className="tn-sheet-panel-wrap">
              <InvestigationPanel
                isOpen={panelOpen}
                onClose={() => setPanelOpen(false)}
                selectedNode={selectedNodeObj}
                selectedEdge={selectedEdgeObj}
                nodes={styledNodes}
                edges={styledEdges}
                viewMode={viewMode}
                actionBanner={actionBanner}
                onSelectNodeById={(nid) => {
                  setSelectedNodeId(nid);
                  setSelectedEdgeId(null);
                  setPanelOpen(true);
                }}
                onSelectEdgeById={handleSelectEdge}
                onFocusCustomer={handleCustomerSelect}
                onExpandNode={handleExpandNode}
                onInvestigateCustomer={(custId) => navigate(`/customer_summary?cust_id=${custId}`)}
                onViewTransactionDetails={(txn) => setModalTransaction(txn)}
                onFreezeToggle={handleFreezeToggle}
                onReviewToggle={handleReviewToggle}
              />
            </div>
          </BottomSheet>
        ) : (
          <InvestigationPanel
            isOpen={panelOpen}
            onClose={() => setPanelOpen(false)}
            selectedNode={selectedNodeObj}
            selectedEdge={selectedEdgeObj}
            nodes={styledNodes}
            edges={styledEdges}
            viewMode={viewMode}
            actionBanner={actionBanner}
            onSelectNodeById={(nid) => {
              setSelectedNodeId(nid);
              setSelectedEdgeId(null);
              setPanelOpen(true);
            }}
            onSelectEdgeById={handleSelectEdge}
            onFocusCustomer={handleCustomerSelect}
            onExpandNode={handleExpandNode}
            onInvestigateCustomer={(custId) => navigate(`/customer_summary?cust_id=${custId}`)}
            onViewTransactionDetails={(txn) => setModalTransaction(txn)}
            onFreezeToggle={handleFreezeToggle}
            onReviewToggle={handleReviewToggle}
          />
        )}
      </div>

      {/* Mobile Network Filters Bottom Sheet */}
      {isMobile && (
        <MobileFilterSheet
          open={showFiltersDrawer}
          onClose={() => setShowFiltersDrawer(false)}
          title="Network Filters"
          subtitle="Refine visible entities and transaction flows"
          onReset={handleResetFilters}
          hasActiveFilters={activeFilterCount > 0}
        >
          <div className="ct-filter-field">
            <label htmlFor="m-tn-search">Search Entity or Transaction</label>
            <input
              id="m-tn-search"
              type="search"
              className="ct-input"
              placeholder="Customer, merchant, UPI, or TXN ID..."
              value={filters.searchQuery}
              onChange={(e) => setFilters((prev) => ({ ...prev, searchQuery: e.target.value }))}
            />
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              minHeight: '44px',
              padding: '0 12px',
              borderRadius: 'var(--radius-md)',
              border: `1px solid ${filters.onlySuspicious ? 'var(--color-critical-border)' : 'var(--color-border)'}`,
              background: filters.onlySuspicious ? 'var(--color-critical-bg)' : 'var(--color-bg-subtle)',
              fontWeight: 600,
              fontSize: '14px',
              color: filters.onlySuspicious ? 'var(--color-fraud-red)' : 'var(--color-navy-primary)',
            }}
          >
            <input
              type="checkbox"
              checked={filters.onlySuspicious}
              onChange={(e) => setFilters((prev) => ({ ...prev, onlySuspicious: e.target.checked }))}
              style={{ width: '18px', height: '18px' }}
            />
            Show Suspicious Flows Only
          </label>

          <div className="ct-filter-field">
            <label htmlFor="m-tn-risk">Risk Level</label>
            <select
              id="m-tn-risk"
              className="ct-select"
              value={filters.riskLevel}
              onChange={(e) => setFilters((prev) => ({ ...prev, riskLevel: e.target.value }))}
            >
              <option value="ALL">All Risk Levels</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low / Normal</option>
            </select>
          </div>

          <div className="ct-filter-field">
            <label htmlFor="m-tn-dir">Transaction Direction</label>
            <select
              id="m-tn-dir"
              className="ct-select"
              value={filters.direction}
              onChange={(e) => setFilters((prev) => ({ ...prev, direction: e.target.value }))}
            >
              <option value="ALL">All Directions</option>
              <option value="DEBIT">Outgoing (DEBIT)</option>
              <option value="CREDIT">Incoming (CREDIT)</option>
            </select>
          </div>

          <div className="ct-filter-row-2">
            <div className="ct-filter-field">
              <label htmlFor="m-tn-min">Min Amount (₹)</label>
              <input
                id="m-tn-min"
                type="number"
                min="0"
                placeholder="0"
                className="ct-input"
                value={filters.minAmount}
                onChange={(e) => setFilters((prev) => ({ ...prev, minAmount: e.target.value }))}
              />
            </div>
            <div className="ct-filter-field">
              <label htmlFor="m-tn-max">Max Amount (₹)</label>
              <input
                id="m-tn-max"
                type="number"
                min="0"
                placeholder="Any"
                className="ct-input"
                value={filters.maxAmount}
                onChange={(e) => setFilters((prev) => ({ ...prev, maxAmount: e.target.value }))}
              />
            </div>
          </div>

          <div className="ct-filter-row-2">
            <div className="ct-filter-field">
              <label htmlFor="m-tn-from">Date From</label>
              <input
                id="m-tn-from"
                type="date"
                className="ct-input"
                value={filters.dateFrom}
                min={baseData?.dateBounds?.minDate || undefined}
                max={baseData?.dateBounds?.maxDate || undefined}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
              />
            </div>
            <div className="ct-filter-field">
              <label htmlFor="m-tn-to">Date To</label>
              <input
                id="m-tn-to"
                type="date"
                className="ct-input"
                value={filters.dateTo}
                min={baseData?.dateBounds?.minDate || undefined}
                max={baseData?.dateBounds?.maxDate || undefined}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
              />
            </div>
          </div>
        </MobileFilterSheet>
      )}

      {/* Transaction Details Modal */}
      <TransactionDetailModal
        transaction={modalTransaction}
        onClose={() => setModalTransaction(null)}
        onInvestigateCustomer={(custId) => navigate(`/customer_summary?cust_id=${custId}`)}
      />
    </div>
  );
}

export default function UpiGraphExplorer() {
  return (
    <ReactFlowProvider>
      <TransactionNetworkInner />
    </ReactFlowProvider>
  );
}
