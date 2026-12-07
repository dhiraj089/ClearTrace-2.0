/**
 * ClearTrace Investigation & Graph Service
 *
 * Combines dataService, fraudDetection, and storageService to power
 * Dashboard, History, Customer Investigation, and UPI Graph Explorer.
 */

import { loadDataset, findCustomer } from './dataService.js';
import {
  analyzeAllCustomers,
  detectCustomerAnomalies,
  getRiskLevel,
  getCriticalAnomalies,
  buildRuleBasedAssessment,
  computeCustomerHeuristicScore,
  buildCustomerInvestigationSummary,
  FRAUD_RULES_CATALOG,
} from './fraudDetection.js';
import {
  getCustomerControls,
  getAllCustomerControls,
  getCustomerNotes,
  getCustomerActionHistory,
} from './storageService.js';

export async function getDashboardOverview() {
  const dataset = await loadDataset();
  const analysis = analyzeAllCustomers(dataset);
  const controlsMap = getAllCustomerControls();

  const profilesWithControls = analysis.customer_profiles.map((p) => ({
    ...p,
    controls: controlsMap[p.customer_uuid] || getCustomerControls(p.customer_uuid),
  }));

  return {
    ...analysis,
    customer_profiles: profilesWithControls,
  };
}

/**
 * Load centralized dataset, deterministic fraud analysis, and local controls
 * for the Transaction Network Intelligence workspace.
 */
export async function getTransactionNetworkBaseData() {
  const dataset = await loadDataset();
  const analysis = analyzeAllCustomers(dataset);
  const controlsMap = getAllCustomerControls();

  // Compute deterministic default customer: highest risk_score, then anomaly_count, then customer_uuid
  const sortedProfiles = [...analysis.customer_profiles].sort(
    (a, b) =>
      b.risk_score - a.risk_score ||
      b.anomaly_count - a.anomaly_count ||
      a.customer_uuid.localeCompare(b.customer_uuid)
  );

  // Include customers with 0 transactions as fallback if needed
  const profileById = new Map(sortedProfiles.map((p) => [p.customer_uuid, p]));
  const allCustomerOptions = dataset.customers
    .map((c) => {
      const prof = profileById.get(c.customer_uuid);
      return {
        customer_uuid: c.customer_uuid,
        full_name: c.full_name,
        upi_id: c.upi_id,
        bank_name: c.bank_name,
        city: c.city,
        risk_level: prof ? prof.risk_level : 'LOW',
        risk_score: prof ? prof.risk_score : 0,
        anomaly_count: prof ? prof.anomaly_count : 0,
        txn_count: prof ? prof.txn_count : 0,
        total_amount: prof ? prof.total_amount : 0,
        is_account_blocked: Boolean(c.is_account_blocked),
        controls: controlsMap[c.customer_uuid] || getCustomerControls(c.customer_uuid),
      };
    })
    .sort(
      (a, b) =>
        b.risk_score - a.risk_score ||
        b.anomaly_count - a.anomaly_count ||
        b.txn_count - a.txn_count ||
        a.customer_uuid.localeCompare(b.customer_uuid)
    );

  const defaultCustomerId =
    sortedProfiles[0]?.customer_uuid || allCustomerOptions[0]?.customer_uuid || '';

  // Compute min/max date bounds from actual dataset timestamps
  const timestamps = dataset.transactions
    .map((t) => String(t.transaction_timestamp || '').slice(0, 10))
    .filter(Boolean)
    .sort();

  return {
    dataset,
    analysis,
    controlsMap,
    allCustomerOptions,
    defaultCustomerId,
    dateBounds: {
      minDate: timestamps[0] || '',
      maxDate: timestamps[timestamps.length - 1] || '',
    },
  };
}

export async function getCustomerInvestigation(custIdOrUpi) {
  const dataset = await loadDataset();
  const customer = await findCustomer(custIdOrUpi);
  if (!customer) {
    return { error: 'Customer not found' };
  }

  const custTxns = dataset.txnsByCustomer.get(customer.customer_uuid) || [];
  const anomalies = detectCustomerAnomalies(customer, custTxns, dataset.merchantMap);
  const riskLevel = getRiskLevel(anomalies);
  const overallRiskScore =
    anomalies.length > 0 ? Math.max(...anomalies.map((a) => a.risk_score)) : 0;
  const heuristicBreakdown = computeCustomerHeuristicScore(anomalies, custTxns.length);
  const criticalAnomalies = getCriticalAnomalies(anomalies);
  const assessmentReport = buildRuleBasedAssessment(customer, custTxns, anomalies, riskLevel);
  const controls = getCustomerControls(customer.customer_uuid);
  const notes = getCustomerNotes(customer.customer_uuid);
  const customerActions = getCustomerActionHistory(customer.customer_uuid);

  const anomalyByTxnId = new Map(anomalies.map((a) => [a.transaction.transaction_uuid, a]));

  const enrichedTxns = [...custTxns]
    .sort((a, b) => String(b.transaction_timestamp).localeCompare(String(a.transaction_timestamp)))
    .map((t) => {
      const merch = dataset.merchantMap.get(t.merchant_uuid);
      const anom = anomalyByTxnId.get(t.transaction_uuid) || null;
      return {
        ...t,
        merchant_name: merch ? merch.merchant_name : 'Unknown',
        merchant_category: merch ? merch.merchant_category : '',
        merchant_city: merch ? merch.merchant_city : '',
        merchant_verified: merch ? Boolean(merch.is_verified) : null,
        is_flagged: Boolean(anom),
        risk_score: anom ? anom.risk_score : 0,
        severity: anom ? anom.severity : 'NORMAL',
        triggered_rules: anom ? anom.anomalies : [],
        flag_summary: anom ? anom.detail : '',
      };
    });

  const enrichedTxnMap = new Map(enrichedTxns.map((t) => [t.transaction_uuid, t]));

  // Flat evidence list across all 6 deterministic rules
  const evidenceItems = [];
  const ruleCounts = {};
  for (const r of FRAUD_RULES_CATALOG) {
    ruleCounts[r.code] = 0;
  }

  for (const anom of anomalies) {
    const fullTxn = enrichedTxnMap.get(anom.transaction.transaction_uuid) || anom.transaction;
    for (let idx = 0; idx < anom.anomalies.length; idx++) {
      const rule = anom.anomalies[idx];
      ruleCounts[rule.type] = (ruleCounts[rule.type] || 0) + 1;
      evidenceItems.push({
        id: `${anom.transaction.transaction_uuid}-${rule.type}-${idx}`,
        type: rule.type,
        label: rule.label || rule.type.replace(/_/g, ' '),
        severity: rule.severity,
        weight: rule.weight || 1,
        transaction_uuid: anom.transaction.transaction_uuid,
        transaction_timestamp: anom.transaction.transaction_timestamp,
        transaction_amount: Number(anom.transaction.transaction_amount || 0),
        merchant_name: anom.merchant_name,
        expected_value: rule.expected_value || '',
        observed_value: rule.observed_value || '',
        explanation: rule.explanation || rule.detail,
        detail: rule.detail,
        transaction: fullTxn,
      });
    }
  }

  // Sort evidence by severity weight descending, then timestamp descending
  const sevOrder = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
  evidenceItems.sort(
    (a, b) =>
      (sevOrder[b.severity] || 0) - (sevOrder[a.severity] || 0) ||
      String(b.transaction_timestamp).localeCompare(String(a.transaction_timestamp))
  );

  // Totals & distributions (strictly from real customer dataset values)
  const totalAmount = enrichedTxns.reduce((sum, t) => sum + Number(t.transaction_amount || 0), 0);
  const suspiciousAmount = enrichedTxns
    .filter((t) => t.is_flagged)
    .reduce((sum, t) => sum + Number(t.transaction_amount || 0), 0);

  const merchantAgg = new Map();
  for (const t of enrichedTxns) {
    const key = t.merchant_name || t.merchant_uuid || 'Unknown';
    if (!merchantAgg.has(key)) {
      merchantAgg.set(key, { merchant_name: key, count: 0, flagged_count: 0, total_amount: 0 });
    }
    const m = merchantAgg.get(key);
    m.count += 1;
    if (t.is_flagged) m.flagged_count += 1;
    m.total_amount += Number(t.transaction_amount || 0);
  }
  const merchantDistribution = Array.from(merchantAgg.values())
    .map((m) => ({ ...m, total_amount: Math.round(m.total_amount * 100) / 100 }))
    .sort((a, b) => b.total_amount - a.total_amount);

  const structuredSummary = buildCustomerInvestigationSummary({
    customer,
    transactions: enrichedTxns,
    anomalies,
    riskLevel,
    heuristicBreakdown,
    controls,
    notes,
    customerActions,
  });

  return {
    customer,
    all_customer_txns: enrichedTxns,
    anomalies,
    critical_anomalies: criticalAnomalies,
    evidence_items: evidenceItems,
    rule_counts: ruleCounts,
    all_anomalies_count: anomalies.length,
    overall_risk_score: overallRiskScore,
    heuristic_score: heuristicBreakdown.score,
    heuristic_score_breakdown: heuristicBreakdown,
    risk_level: riskLevel,
    total_amount: Math.round(totalAmount * 100) / 100,
    suspicious_amount: Math.round(suspiciousAmount * 100) / 100,
    merchant_distribution: merchantDistribution,
    assessment_report: assessmentReport,
    structured_summary: structuredSummary,
    total_txns_analyzed: custTxns.length,
    controls,
    customer_action_history: customerActions,
  };
}

/**
 * Build real ReactFlow graph nodes and edges from the local synthetic dataset
 * using the shared fraudDetection engine.
 */
export async function getUpiGraphData({
  focus = '',
  onlySuspicious = false,
  minAmount = 0,
  txType = 'ALL',
} = {}) {
  const dataset = await loadDataset();
  const analysis = analyzeAllCustomers(dataset);
  const controlsMap = getAllCustomerControls();

  const flaggedTxnIds = new Set(
    analysis.flagged_transactions.map((f) => f.transaction.transaction_uuid)
  );
  const profileByCustomer = new Map(
    analysis.customer_profiles.map((p) => [p.customer_uuid, p])
  );

  // Track real incoming & outgoing amounts per node
  const nodeStats = new Map();
  const ensureStats = (id) => {
    if (!nodeStats.has(id)) {
      nodeStats.set(id, { totalSent: 0, totalReceived: 0, txCount: 0, suspiciousCount: 0 });
    }
    return nodeStats.get(id);
  };

  // Build all edges first (filtered by txType, minAmount, onlySuspicious)
  const rawEdges = [];
  for (const t of dataset.transactions) {
    const amt = Number(t.transaction_amount || 0);
    const isSuspicious = flaggedTxnIds.has(t.transaction_uuid);

    if (txType !== 'ALL' && t.transaction_type !== txType) continue;
    if (minAmount > 0 && amt < minAmount) continue;
    if (onlySuspicious && !isSuspicious) continue;

    const cNodeId = `c_${t.customer_uuid}`;
    const mNodeId = `m_${t.merchant_uuid}`;
    // DEBIT: customer -> merchant; CREDIT: merchant -> customer
    const source = t.transaction_type === 'CREDIT' ? mNodeId : cNodeId;
    const target = t.transaction_type === 'CREDIT' ? cNodeId : mNodeId;

    const srcStats = ensureStats(source);
    const tgtStats = ensureStats(target);
    srcStats.totalSent += amt;
    srcStats.txCount += 1;
    tgtStats.totalReceived += amt;
    tgtStats.txCount += 1;
    if (isSuspicious) {
      srcStats.suspiciousCount += 1;
      tgtStats.suspiciousCount += 1;
    }

    const formattedAmt = `₹${amt.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    rawEdges.push({
      id: `e_${t.transaction_uuid}`,
      source,
      target,
      label: formattedAmt,
      animated: isSuspicious,
      type: 'smoothstep',
      style: {
        stroke: isSuspicious ? '#B42318' : '#64748B',
        strokeWidth: isSuspicious ? 2.2 : 1.4,
      },
      labelStyle: {
        fill: isSuspicious ? '#B42318' : '#64748B',
        fontSize: 10,
        fontWeight: isSuspicious ? 'bold' : 'normal',
      },
      data: {
        transaction_uuid: t.transaction_uuid,
        transaction_type: t.transaction_type,
        transaction_amount: amt,
        transaction_timestamp: t.transaction_timestamp,
        transaction_location: t.transaction_location,
        transaction_status: t.transaction_status,
        isSuspicious,
      },
    });
  }

  // Build all nodes
  const allNodes = new Map();

  for (const c of dataset.customers) {
    const nid = `c_${c.customer_uuid}`;
    const stats = nodeStats.get(nid) || { totalSent: 0, totalReceived: 0, txCount: 0, suspiciousCount: 0 };
    if ((onlySuspicious || minAmount > 0 || txType !== 'ALL') && stats.txCount === 0) continue;

    const prof = profileByCustomer.get(c.customer_uuid);
    const controls = controlsMap[c.customer_uuid] || getCustomerControls(c.customer_uuid);
    const isFlagged = Boolean(prof && prof.anomaly_count > 0) || c.is_account_blocked;

    allNodes.set(nid, {
      id: nid,
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        entityId: c.customer_uuid,
        entityType: 'customer',
        name: c.full_name,
        upi: c.upi_id,
        bank: c.bank_name,
        city: c.city,
        riskLevel: prof ? prof.risk_level : 'LOW',
        riskScore: prof ? prof.risk_score : 0,
        anomalyCount: prof ? prof.anomaly_count : 0,
        flagged: isFlagged,
        totalSent: Math.round(stats.totalSent * 100) / 100,
        totalReceived: Math.round(stats.totalReceived * 100) / 100,
        txCount: stats.txCount,
        suspiciousCount: stats.suspiciousCount,
        controls,
      },
    });
  }

  for (const m of dataset.merchants) {
    const nid = `m_${m.merchant_uuid}`;
    const stats = nodeStats.get(nid) || { totalSent: 0, totalReceived: 0, txCount: 0, suspiciousCount: 0 };
    if ((onlySuspicious || minAmount > 0 || txType !== 'ALL') && stats.txCount === 0) continue;

    allNodes.set(nid, {
      id: nid,
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        entityId: m.merchant_uuid,
        entityType: 'merchant',
        name: m.merchant_name,
        upi: m.merchant_upi_id,
        bank: m.merchant_bank_name,
        category: m.merchant_category,
        city: m.merchant_city,
        riskLevel: stats.suspiciousCount > 0 ? 'REVIEW' : 'NORMAL',
        riskScore: 0,
        anomalyCount: stats.suspiciousCount,
        flagged: stats.suspiciousCount > 0,
        totalSent: Math.round(stats.totalSent * 100) / 100,
        totalReceived: Math.round(stats.totalReceived * 100) / 100,
        txCount: stats.txCount,
        suspiciousCount: stats.suspiciousCount,
        controls: null,
      },
    });
  }

  // Optional search focus (2-hop BFS around matching node(s))
  let finalNodes = allNodes;
  let finalEdges = rawEdges.filter((e) => allNodes.has(e.source) && allNodes.has(e.target));
  let matchedNodeId = null;

  const q = String(focus || '').trim().toLowerCase();
  if (q) {
    const matchedIds = [];
    for (const [nid, node] of allNodes.entries()) {
      const hay = `${node.data.entityId} ${node.data.name} ${node.data.upi} ${node.data.bank}`.toLowerCase();
      if (hay.includes(q)) {
        matchedIds.push(nid);
      }
    }

    if (matchedIds.length > 0) {
      matchedNodeId = matchedIds[0];
      const adj = new Map();
      for (const e of finalEdges) {
        if (!adj.has(e.source)) adj.set(e.source, []);
        if (!adj.has(e.target)) adj.set(e.target, []);
        adj.get(e.source).push(e);
        adj.get(e.target).push(e);
      }

      const visited = new Map();
      const queue = [];
      for (const id of matchedIds.slice(0, 5)) {
        visited.set(id, 0);
        queue.push(id);
      }

      while (queue.length > 0) {
        const curr = queue.shift();
        const depth = visited.get(curr);
        if (depth >= 2) continue;
        for (const e of adj.get(curr) || []) {
          const other = e.source === curr ? e.target : e.source;
          if (!visited.has(other) && allNodes.has(other)) {
            visited.set(other, depth + 1);
            queue.push(other);
          }
        }
      }

      finalNodes = new Map();
      for (const id of visited.keys()) {
        finalNodes.set(id, allNodes.get(id));
      }
      finalEdges = finalEdges.filter((e) => finalNodes.has(e.source) && finalNodes.has(e.target));
    } else {
      finalNodes = new Map();
      finalEdges = [];
    }
  }

  // Deterministic 2-column layered layout (Customers on left, Merchants on right, suspicious first)
  const customerNodes = [];
  const merchantNodes = [];
  for (const node of finalNodes.values()) {
    if (node.data.entityType === 'customer') customerNodes.push(node);
    else merchantNodes.push(node);
  }

  customerNodes.sort((a, b) => Number(b.data.flagged) - Number(a.data.flagged) || b.data.riskScore - a.data.riskScore);
  merchantNodes.sort((a, b) => b.data.suspiciousCount - a.data.suspiciousCount || b.data.txCount - a.data.txCount);

  customerNodes.forEach((node, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    node.position = { x: col * 220, y: row * 155 };
  });

  merchantNodes.forEach((node, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    node.position = { x: 680 + col * 220, y: row * 165 };
  });

  return {
    nodes: [...customerNodes, ...merchantNodes],
    edges: finalEdges,
    matchedNodeId,
    summary: {
      totalNodes: finalNodes.size,
      totalEdges: finalEdges.length,
      suspiciousEdges: finalEdges.filter((e) => e.data.isSuspicious).length,
    },
  };
}
