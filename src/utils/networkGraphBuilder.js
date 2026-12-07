/**
 * ClearTrace Transaction Network Graph Builder
 *
 * Pure deterministic graph construction from the centralized dataset & fraudDetection analysis.
 * Guarantees exact transaction counts and financial totals with zero double-counting.
 */

import { MarkerType } from 'reactflow';
import {
  layoutCustomerNetwork,
  layoutClusteredNetwork,
  attachEdgeRouting,
  getEdgeStrokeWidth,
  formatInr,
} from './networkLayout.js';

const SEVERITY_RANK = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
  NORMAL: 0,
};

function getHighestSeverity(txns) {
  let best = 'NORMAL';
  for (const t of txns) {
    const sev = t.severity || 'NORMAL';
    if ((SEVERITY_RANK[sev] || 0) > (SEVERITY_RANK[best] || 0)) {
      best = sev;
    }
  }
  return best;
}

export function buildTransactionNetworkGraph(
  baseData,
  {
    viewMode = 'customer', // 'customer' | 'suspicious' | 'full'
    selectedCustomerId = '',
    expandedNodeIds = [],
    fullNetworkClusterMode = 'all', // 'top_risk' | 'all'
    filters = {},
  } = {}
) {
  if (!baseData || !baseData.dataset || !baseData.analysis) {
    return {
      nodes: [],
      edges: [],
      kpis: {
        connectedEntities: 0,
        customerCount: 0,
        merchantCount: 0,
        totalTransactions: 0,
        totalValue: 0,
        flaggedTransactions: 0,
        aggregatedEdgeCount: 0,
      },
      meta: {
        hiddenNodeCount: 0,
        totalDatasetTransactions: 0,
      },
    };
  }

  const { dataset, analysis, controlsMap } = baseData;
  const {
    searchQuery = '',
    riskLevel = 'ALL',
    onlySuspicious = false,
    direction = 'ALL', // 'ALL' | 'DEBIT' | 'CREDIT'
    minAmount = '',
    maxAmount = '',
    dateFrom = '',
    dateTo = '',
  } = filters;

  const profileByCustomer = new Map(
    analysis.customer_profiles.map((p) => [p.customer_uuid, p])
  );

  // 1. Pre-index global transaction counts per entity (for "can expand" detection)
  const globalTxnsByEntity = new Map();
  for (const t of analysis.all_enriched_transactions) {
    const cId = `c_${t.customer_uuid}`;
    const mId = `m_${t.merchant_uuid}`;
    if (!globalTxnsByEntity.has(cId)) globalTxnsByEntity.set(cId, []);
    if (!globalTxnsByEntity.has(mId)) globalTxnsByEntity.set(mId, []);
    globalTxnsByEntity.get(cId).push(t);
    globalTxnsByEntity.get(mId).push(t);
  }

  // 2. Apply user filters to all enriched transactions
  const q = String(searchQuery || '').trim().toLowerCase();
  const minAmtNum = minAmount !== '' && minAmount !== null ? Number(minAmount) : null;
  const maxAmtNum = maxAmount !== '' && maxAmount !== null ? Number(maxAmount) : null;

  const matchesFilters = (t) => {
    const amt = Number(t.transaction_amount || 0);
    if (onlySuspicious && !t.is_flagged) return false;
    if (direction !== 'ALL' && t.transaction_type !== direction) return false;

    if (riskLevel !== 'ALL') {
      if (riskLevel === 'LOW') {
        if (t.is_flagged && t.severity !== 'LOW') return false;
      } else if (t.severity !== riskLevel) {
        return false;
      }
    }

    if (minAmtNum !== null && !Number.isNaN(minAmtNum) && amt < minAmtNum) return false;
    if (maxAmtNum !== null && !Number.isNaN(maxAmtNum) && amt > maxAmtNum) return false;

    const txDate = String(t.transaction_timestamp || '').slice(0, 10);
    if (dateFrom && txDate < dateFrom) return false;
    if (dateTo && txDate > dateTo) return false;

    if (q) {
      const merch = dataset.merchantMap.get(t.merchant_uuid);
      const hay = [
        t.transaction_uuid,
        t.upi_reference_id,
        t.customer_uuid,
        t.customer_name,
        t.customer_upi,
        t.bank_name,
        t.merchant_uuid,
        t.merchant_name,
        merch?.merchant_upi_id || '',
        merch?.merchant_category || '',
        t.transaction_location,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  };

  // 3. Select transactions based on active view mode
  const expandedSet = new Set(expandedNodeIds);
  let candidateTxns = [];
  const forcedNodeIds = new Set();

  if (viewMode === 'customer') {
    const activeCustId = selectedCustomerId || baseData.defaultCustomerId;
    if (activeCustId && dataset.customerMap.has(activeCustId)) {
      forcedNodeIds.add(`c_${activeCustId}`);
    }

    candidateTxns = analysis.all_enriched_transactions.filter((t) => {
      const cNodeId = `c_${t.customer_uuid}`;
      const mNodeId = `m_${t.merchant_uuid}`;
      const connectedToCenter = t.customer_uuid === activeCustId;
      const connectedToExpanded = expandedSet.has(cNodeId) || expandedSet.has(mNodeId);
      return (connectedToCenter || connectedToExpanded) && matchesFilters(t);
    });
  } else if (viewMode === 'suspicious') {
    candidateTxns = analysis.all_enriched_transactions.filter(
      (t) => t.is_flagged && matchesFilters(t)
    );
  } else {
    // 'full' mode
    candidateTxns = analysis.all_enriched_transactions.filter(matchesFilters);
  }

  // Optional progressive focus in Full Network mode for dense graphs
  let hiddenNodeCount = 0;
  let visibleTxns = candidateTxns;

  if (viewMode === 'full' && fullNetworkClusterMode === 'top_risk') {
    // Keep high-risk / flagged entities and their direct 1-hop transactions
    const flaggedEntityIds = new Set();
    for (const t of candidateTxns) {
      if (t.is_flagged) {
        flaggedEntityIds.add(`c_${t.customer_uuid}`);
        flaggedEntityIds.add(`m_${t.merchant_uuid}`);
      }
    }
    if (flaggedEntityIds.size > 0) {
      const allEntityIds = new Set();
      for (const t of candidateTxns) {
        allEntityIds.add(`c_${t.customer_uuid}`);
        allEntityIds.add(`m_${t.merchant_uuid}`);
      }
      visibleTxns = candidateTxns.filter(
        (t) =>
          flaggedEntityIds.has(`c_${t.customer_uuid}`) ||
          flaggedEntityIds.has(`m_${t.merchant_uuid}`) ||
          expandedSet.has(`c_${t.customer_uuid}`) ||
          expandedSet.has(`m_${t.merchant_uuid}`)
      );
      const keptEntityIds = new Set();
      for (const t of visibleTxns) {
        keptEntityIds.add(`c_${t.customer_uuid}`);
        keptEntityIds.add(`m_${t.merchant_uuid}`);
      }
      hiddenNodeCount = Math.max(0, allEntityIds.size - keptEntityIds.size);
    }
  }

  // 4. Aggregate transactions by directed pair (source -> target)
  const edgeGroups = new Map();
  const nodeStats = new Map();

  const ensureNodeStat = (nid) => {
    if (!nodeStats.has(nid)) {
      nodeStats.set(nid, {
        txCount: 0,
        flaggedCount: 0,
        totalVolume: 0,
        totalSent: 0,
        totalReceived: 0,
        connectedIds: new Set(),
      });
    }
    return nodeStats.get(nid);
  };

  for (const t of visibleTxns) {
    const cNodeId = `c_${t.customer_uuid}`;
    const mNodeId = `m_${t.merchant_uuid}`;
    const isCredit = t.transaction_type === 'CREDIT';
    const source = isCredit ? mNodeId : cNodeId;
    const target = isCredit ? cNodeId : mNodeId;
    const amt = Number(t.transaction_amount || 0);

    const srcStat = ensureNodeStat(source);
    const tgtStat = ensureNodeStat(target);

    srcStat.txCount += 1;
    srcStat.totalVolume += amt;
    srcStat.totalSent += amt;
    srcStat.connectedIds.add(target);

    tgtStat.txCount += 1;
    tgtStat.totalVolume += amt;
    tgtStat.totalReceived += amt;
    tgtStat.connectedIds.add(source);

    if (t.is_flagged) {
      srcStat.flaggedCount += 1;
      tgtStat.flaggedCount += 1;
    }

    const edgeKey = `${source}->${target}`;
    if (!edgeGroups.has(edgeKey)) {
      edgeGroups.set(edgeKey, {
        id: `agg_${edgeKey}`,
        source,
        target,
        direction: t.transaction_type,
        customerUuid: t.customer_uuid,
        merchantUuid: t.merchant_uuid,
        transactions: [],
      });
    }
    edgeGroups.get(edgeKey).transactions.push(t);
  }

  // Include forced center customer node in Customer Network mode (even if filters yield 0 txns,
  // unless filters actively excluded everything — we only keep center node if no active filters
  // OR if the customer simply has 0 transactions in the dataset)
  const hasActiveFilters = Boolean(
    q ||
      onlySuspicious ||
      riskLevel !== 'ALL' ||
      direction !== 'ALL' ||
      minAmount !== '' ||
      maxAmount !== '' ||
      dateFrom ||
      dateTo
  );

  const visibleNodeIds = new Set(nodeStats.keys());
  if (viewMode === 'customer' && !hasActiveFilters) {
    for (const id of forcedNodeIds) visibleNodeIds.add(id);
  }

  // 5. Build ReactFlow nodes
  const rawNodes = [];
  let customerCount = 0;
  let merchantCount = 0;

  for (const nid of visibleNodeIds) {
    const stat = nodeStats.get(nid) || {
      txCount: 0,
      flaggedCount: 0,
      totalVolume: 0,
      totalSent: 0,
      totalReceived: 0,
      connectedIds: new Set(),
    };

    const totalGlobalTxns = (globalTxnsByEntity.get(nid) || []).length;
    const hasMoreConnections = totalGlobalTxns > stat.txCount;

    if (nid.startsWith('c_')) {
      const cid = nid.slice(2);
      const cust = dataset.customerMap.get(cid);
      if (!cust) continue;
      customerCount += 1;
      const prof = profileByCustomer.get(cid);
      const controls = controlsMap[cid] || null;
      const riskLevelVal = prof ? prof.risk_level : 'LOW';
      const riskScoreVal = prof ? prof.risk_score : 0;
      const isFlagged = stat.flaggedCount > 0 || Boolean(prof && prof.anomaly_count > 0) || Boolean(cust.is_account_blocked);

      rawNodes.push({
        id: nid,
        type: 'customerNode',
        position: { x: 0, y: 0 },
        data: {
          entityId: cust.customer_uuid,
          entityType: 'customer',
          name: cust.full_name,
          upi: cust.upi_id,
          bank: cust.bank_name,
          city: cust.city,
          homeBranch: cust.home_branch,
          accountBalance: Number(cust.account_balance || 0),
          kycStatus: cust.kyc_status,
          riskLevel: riskLevelVal,
          riskScore: riskScoreVal,
          flagged: isFlagged,
          isCenter: viewMode === 'customer' && cust.customer_uuid === (selectedCustomerId || baseData.defaultCustomerId),
          txCount: stat.txCount,
          flaggedCount: stat.flaggedCount,
          totalVolume: Math.round(stat.totalVolume * 100) / 100,
          totalSent: Math.round(stat.totalSent * 100) / 100,
          totalReceived: Math.round(stat.totalReceived * 100) / 100,
          connectedCount: stat.connectedIds.size,
          hasMoreConnections,
          isExpanded: expandedSet.has(nid),
          controls,
        },
      });
    } else if (nid.startsWith('m_')) {
      const mid = nid.slice(2);
      const merch = dataset.merchantMap.get(mid);
      if (!merch) continue;
      merchantCount += 1;

      const connectedCustomers = Array.from(stat.connectedIds)
        .filter((id) => id.startsWith('c_'))
        .map((id) => {
          const c = dataset.customerMap.get(id.slice(2));
          const p = profileByCustomer.get(id.slice(2));
          return c
            ? {
                customer_uuid: c.customer_uuid,
                full_name: c.full_name,
                upi_id: c.upi_id,
                risk_level: p ? p.risk_level : 'LOW',
              }
            : null;
        })
        .filter(Boolean);

      rawNodes.push({
        id: nid,
        type: 'merchantNode',
        position: { x: 0, y: 0 },
        data: {
          entityId: merch.merchant_uuid,
          entityType: 'merchant',
          name: merch.merchant_name,
          upi: merch.merchant_upi_id,
          bank: merch.merchant_bank_name,
          category: merch.merchant_category,
          city: merch.merchant_city,
          rating: merch.merchant_rating,
          isVerified: Boolean(merch.is_verified),
          riskLevel: stat.flaggedCount > 0 ? 'FLAGGED' : 'NORMAL',
          riskScore: stat.flaggedCount,
          flagged: stat.flaggedCount > 0,
          txCount: stat.txCount,
          flaggedCount: stat.flaggedCount,
          totalVolume: Math.round(stat.totalVolume * 100) / 100,
          totalSent: Math.round(stat.totalSent * 100) / 100,
          totalReceived: Math.round(stat.totalReceived * 100) / 100,
          connectedCount: connectedCustomers.length,
          connectedCustomers,
          hasMoreConnections,
          isExpanded: expandedSet.has(nid),
          controls: null,
        },
      });
    }
  }

  // 6. Build aggregated ReactFlow edges
  const rawEdges = [];
  for (const group of edgeGroups.values()) {
    const sortedTxns = [...group.transactions].sort(
      (a, b) =>
        (b.risk_score || 0) - (a.risk_score || 0) ||
        String(b.transaction_timestamp || '').localeCompare(String(a.transaction_timestamp || ''))
    );

    const totalAmount =
      Math.round(
        sortedTxns.reduce((sum, t) => sum + Number(t.transaction_amount || 0), 0) * 100
      ) / 100;
    const flaggedCount = sortedTxns.filter((t) => t.is_flagged).length;
    const isSuspicious = flaggedCount > 0;
    const maxSeverity = getHighestSeverity(sortedTxns);
    const maxRiskScore = Math.max(0, ...sortedTxns.map((t) => t.risk_score || 0));

    const cust = dataset.customerMap.get(group.customerUuid);
    const merch = dataset.merchantMap.get(group.merchantUuid);

    const isCredit = group.direction === 'CREDIT';
    const senderName = isCredit ? merch?.merchant_name || group.merchantUuid : cust?.full_name || group.customerUuid;
    const senderUpi = isCredit ? merch?.merchant_upi_id || '' : cust?.upi_id || '';
    const receiverName = isCredit ? cust?.full_name || group.customerUuid : merch?.merchant_name || group.merchantUuid;
    const receiverUpi = isCredit ? cust?.upi_id || '' : merch?.merchant_upi_id || '';

    const strokeColor = isSuspicious ? '#B42318' : '#64748B';
    const strokeWidth = getEdgeStrokeWidth(totalAmount);
    const labelText =
      sortedTxns.length > 1
        ? `${formatInr(totalAmount)} · ${sortedTxns.length} txns`
        : formatInr(totalAmount);

    rawEdges.push({
      id: group.id,
      source: group.source,
      target: group.target,
      type: 'transactionEdge',
      animated: false, // Animation reserved strictly for selected edge
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
        color: strokeColor,
      },
      data: {
        labelText,
        totalAmount,
        txCount: sortedTxns.length,
        flaggedCount,
        isSuspicious,
        maxSeverity,
        maxRiskScore,
        direction: group.direction,
        customerUuid: group.customerUuid,
        merchantUuid: group.merchantUuid,
        senderName,
        senderUpi,
        receiverName,
        receiverUpi,
        strokeColor,
        strokeWidth,
        transactions: sortedTxns,
      },
    });
  }

  // 7. Apply view-appropriate automatic layout
  let positionedNodes = rawNodes;
  if (viewMode === 'customer') {
    const centerNodeId = `c_${selectedCustomerId || baseData.defaultCustomerId}`;
    positionedNodes = layoutCustomerNetwork(centerNodeId, rawNodes, rawEdges);
  } else if (viewMode === 'suspicious') {
    positionedNodes = layoutClusteredNetwork(rawNodes, rawEdges, { clusterGap: 145 });
  } else {
    positionedNodes = layoutClusteredNetwork(rawNodes, rawEdges, { clusterGap: 155 });
  }

  // 8. Attach optimal handles & curve offsets based on final positions
  const routedEdges = attachEdgeRouting(positionedNodes, rawEdges);

  // 9. Exact KPI totals directly from unique visible transactions (zero double-counting)
  const totalValue =
    Math.round(
      visibleTxns.reduce((sum, t) => sum + Number(t.transaction_amount || 0), 0) * 100
    ) / 100;
  const flaggedTransactions = visibleTxns.filter((t) => t.is_flagged).length;

  return {
    nodes: positionedNodes,
    edges: routedEdges,
    kpis: {
      connectedEntities: positionedNodes.length,
      customerCount,
      merchantCount,
      totalTransactions: visibleTxns.length,
      totalValue,
      flaggedTransactions,
      aggregatedEdgeCount: routedEdges.length,
    },
    meta: {
      hiddenNodeCount,
      totalDatasetTransactions: analysis.all_enriched_transactions.length,
    },
  };
}
