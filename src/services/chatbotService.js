/**
 * ClearTrace Local Rule-Based Investigation Assistant
 *
 * IMPORTANT: This is a local, deterministic rule-based query assistant backed by
 * the synthetic frontend dataset and localStorage action state — NOT a live Generative AI model.
 *
 * Extensibility: `registerAssistantProvider(providerFn)` allows plugging in a
 * secure, backend-proxied Generative AI provider in a future phase without changing UI code.
 */

import { loadDataset } from './dataService.js';
import {
  analyzeAllCustomers,
  detectCustomerAnomalies,
  getCriticalAnomalies,
  getRiskLevel,
  HIGH_AMOUNT_THRESHOLD,
} from './fraudDetection.js';
import { getAllCustomerControls } from './storageService.js';

let externalProvider = null;

/**
 * Future integration hook for a secure server-proxied Generative AI provider.
 */
export function registerAssistantProvider(providerFn) {
  externalProvider = typeof providerFn === 'function' ? providerFn : null;
}

function formatInr(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function findMatchingCustomer(query, customers) {
  const q = query.toLowerCase();

  // Direct CUSTxxx match
  const custIdMatch = query.match(/\bCUST\d+\b/i);
  if (custIdMatch) {
    const found = customers.find((c) => c.customer_uuid.toLowerCase() === custIdMatch[0].toLowerCase());
    if (found) return found;
  }

  // Direct UPI ID match (something@something)
  const upiMatch = query.match(/[a-z0-9._-]+@[a-z0-9._-]+/i);
  if (upiMatch) {
    const found = customers.find((c) => c.upi_id.toLowerCase() === upiMatch[0].toLowerCase());
    if (found) return found;
  }

  // Full name or partial name match (at least 4 chars token)
  for (const c of customers) {
    if (q.includes(c.full_name.toLowerCase())) return c;
  }
  const tokens = q.split(/[^a-z0-9@._-]+/).filter((t) => t.length >= 4);
  for (const token of tokens) {
    const found = customers.find(
      (c) =>
        c.full_name.toLowerCase().includes(token) ||
        c.upi_id.toLowerCase().includes(token)
    );
    if (found) return found;
  }
  return null;
}

export async function queryLocalAssistant(userMessage) {
  const raw = String(userMessage || '').trim();
  if (!raw) {
    return {
      text: 'Please enter an investigation query. For example: "Show suspicious transactions" or "List critical anomalies".',
      mode: 'rule-based',
    };
  }

  if (externalProvider) {
    return externalProvider(raw);
  }

  const dataset = await loadDataset();
  const analysis = analyzeAllCustomers(dataset);
  const q = raw.toLowerCase();

  // 1. Explain a specific transaction (TXNxxx)
  const txnMatch = raw.match(/\bTXN\d+\b/i);
  if (txnMatch) {
    const txnId = txnMatch[0].toUpperCase();
    const txn = analysis.all_enriched_transactions.find((t) => t.transaction_uuid === txnId);
    if (!txn) {
      return {
        text: `No transaction found with ID **${txnId}** in the local dataset.`,
        mode: 'rule-based',
      };
    }

    const lines = [
      `## Transaction Investigation: ${txn.transaction_uuid}`,
      `**Customer:** ${txn.customer_name} (${txn.customer_uuid} • \`${txn.customer_upi}\`)`,
      `**Merchant:** ${txn.merchant_name} (${txn.merchant_vpa || txn.merchant_uuid})`,
      `**Amount:** ${formatInr(txn.transaction_amount)} (${txn.transaction_type} via ${txn.transaction_mode})`,
      `**Timestamp:** ${txn.transaction_timestamp} | **Location:** ${txn.transaction_location} | **Status:** ${txn.transaction_status}`,
      `**Device / IP:** ${txn.customer_device_id} (${txn.customer_ip_address})`,
      '',
    ];

    if (txn.is_flagged) {
      lines.push(`### Why It Was Flagged (Heuristic Score: ${txn.risk_score} • ${txn.severity})`);
      for (const r of txn.triggered_rules) {
        lines.push(`- **${r.type.replace(/_/g, ' ')}** [${r.severity}]: ${r.detail}`);
      }
    } else {
      lines.push(`**Result:** This transaction passed all six deterministic anomaly rules and was not flagged.`);
    }

    return {
      text: lines.join('\n'),
      mode: 'rule-based',
      links: [{ label: `Investigate ${txn.customer_name}`, to: `/customer_summary?cust_id=${txn.customer_uuid}` }],
    };
  }

  // 2. Show blocked cards and frozen accounts
  if (
    q.includes('blocked') ||
    q.includes('frozen') ||
    q.includes('freeze') ||
    q.includes('card block')
  ) {
    const controls = getAllCustomerControls();
    const blockedOrFrozen = Object.entries(controls)
      .map(([cid, st]) => {
        const c = dataset.customerMap.get(cid);
        const actions = [];
        if (st.credit_card_status === 'BLOCKED') actions.push('Credit Card BLOCKED');
        if (st.debit_card_status === 'BLOCKED') actions.push('Debit Card BLOCKED');
        if (st.account_status === 'FROZEN') actions.push('Account FROZEN');
        if (st.flagged_for_review) actions.push('Flagged for Review');
        return { cid, name: c?.full_name || cid, upi: c?.upi_id || '', actions };
      })
      .filter((item) => item.actions.length > 0);

    // Also include synthetic dataset accounts marked is_account_blocked
    const datasetBlocked = dataset.customers.filter((c) => c.is_account_blocked);

    const lines = ['## Blocked Cards & Frozen Accounts (Local Demo State)'];
    if (blockedOrFrozen.length === 0) {
      lines.push('No local simulated card blocks or account freezes are currently active in browser storage.');
    } else {
      for (const item of blockedOrFrozen) {
        lines.push(`- **${item.name}** (${item.cid}, \`${item.upi}\`): ${item.actions.join(' • ')}`);
      }
    }

    if (datasetBlocked.length > 0) {
      lines.push('');
      lines.push(`### Synthetic Dataset Accounts Marked Blocked (${datasetBlocked.length})`);
      for (const c of datasetBlocked) {
        lines.push(`- **${c.full_name}** (${c.customer_uuid}, \`${c.upi_id}\`) — ${c.bank_name}`);
      }
    }

    return {
      text: lines.join('\n'),
      mode: 'rule-based',
      links: blockedOrFrozen.slice(0, 3).map((b) => ({
        label: `Open ${b.name}`,
        to: `/customer_summary?cust_id=${b.cid}`,
      })),
    };
  }

  // 3. List critical anomalies
  if (q.includes('critical')) {
    const criticalTxns = analysis.flagged_transactions.filter(
      (f) => f.severity === 'CRITICAL' || f.risk_score >= 6
    );
    const lines = [
      `## Critical Anomalies (${criticalTxns.length} Transactions)`,
      `Criteria: Triggered a CRITICAL rule (e.g., Exceeds Balance) or combined heuristic score ≥ 6.`,
      '',
    ];
    if (criticalTxns.length === 0) {
      lines.push('No critical anomalies detected.');
    } else {
      for (const f of criticalTxns.slice(0, 10)) {
        lines.push(
          `- **${f.transaction.transaction_uuid}** — **${f.customer_name}** (${f.customer_uuid}) • ${formatInr(f.transaction.transaction_amount)} at ${f.merchant_name} • Score ${f.risk_score}: ${f.detail}`
        );
      }
    }
    return {
      text: lines.join('\n'),
      mode: 'rule-based',
      links: criticalTxns.slice(0, 3).map((f) => ({
        label: `Investigate ${f.customer_name}`,
        to: `/customer_summary?cust_id=${f.customer_uuid}`,
      })),
    };
  }

  // 4. Show high-value transactions
  if (q.includes('high-value') || q.includes('high value') || q.includes('large') || q.includes('50,000') || q.includes('50000')) {
    const highTxns = analysis.all_enriched_transactions
      .filter((t) => Number(t.transaction_amount) > HIGH_AMOUNT_THRESHOLD)
      .sort((a, b) => b.transaction_amount - a.transaction_amount);

    const lines = [
      `## High-Value Transactions (> ${formatInr(HIGH_AMOUNT_THRESHOLD)})`,
      `Found **${highTxns.length}** transactions exceeding the ₹50,000 rule threshold.`,
      '',
    ];
    for (const t of highTxns.slice(0, 10)) {
      lines.push(
        `- **${t.transaction_uuid}** — **${t.customer_name}** (${t.customer_uuid}) • **${formatInr(t.transaction_amount)}** at ${t.merchant_name} (${t.transaction_location}) • ${t.is_flagged ? `Flagged (${t.severity})` : 'Normal'}`
      );
    }
    return {
      text: lines.join('\n'),
      mode: 'rule-based',
      links: highTxns.slice(0, 3).map((t) => ({
        label: `Investigate ${t.customer_name}`,
        to: `/customer_summary?cust_id=${t.customer_uuid}`,
      })),
    };
  }

  // 5. Show suspicious / flagged transactions
  if (
    q.includes('suspicious') ||
    q.includes('flagged') ||
    q.includes('anomal') ||
    q.includes('fraud')
  ) {
    // Check if asking about a specific customer's anomalies first
    const matchedCust = findMatchingCustomer(raw, dataset.customers);
    if (!matchedCust) {
      const flagged = analysis.flagged_transactions;
      const lines = [
        `## Suspicious / Flagged Transactions (${flagged.length} of ${analysis.kpis.total_transactions})`,
        `Total Flagged Customers: **${analysis.kpis.flagged_customers_count}** | Critical Risk Cases: **${analysis.kpis.critical_count}** | Amount at Risk: **${formatInr(analysis.kpis.total_at_risk_amount)}**`,
        '',
      ];
      for (const f of flagged.slice(0, 10)) {
        lines.push(
          `- **${f.transaction.transaction_uuid}** [${f.severity}, Score ${f.risk_score}] — **${f.customer_name}** (\`${f.customer_upi}\`) • ${formatInr(f.transaction.transaction_amount)} • ${f.anomalies.map((r) => r.type.replace(/_/g, ' ')).join(', ')}`
        );
      }
      if (flagged.length > 10) {
        lines.push('', `_Showing top 10 of ${flagged.length} flagged transactions. Ask "Explain TXN..." for full details._`);
      }
      return {
        text: lines.join('\n'),
        mode: 'rule-based',
        links: [{ label: 'Open History Table', to: '/history' }],
      };
    }
  }

  // 6. Customer lookup (by UPI ID, customer ID, or name) — risk info & transaction summary
  const matchedCustomer = findMatchingCustomer(raw, dataset.customers);
  if (matchedCustomer) {
    const custTxns = dataset.txnsByCustomer.get(matchedCustomer.customer_uuid) || [];
    const anomalies = detectCustomerAnomalies(matchedCustomer, custTxns, dataset.merchantMap);
    const riskLevel = getRiskLevel(anomalies);
    const maxScore = anomalies.length > 0 ? Math.max(...anomalies.map((a) => a.risk_score)) : 0;
    const criticals = getCriticalAnomalies(anomalies);
    const totalSpent = custTxns.reduce((s, t) => s + Number(t.transaction_amount || 0), 0);

    const lines = [
      `## Customer Profile: ${matchedCustomer.full_name} (${matchedCustomer.customer_uuid})`,
      `**UPI ID:** \`${matchedCustomer.upi_id}\` | **Bank:** ${matchedCustomer.bank_name} (${matchedCustomer.city})`,
      `**Balance:** ${formatInr(matchedCustomer.account_balance)} | **KYC:** ${matchedCustomer.kyc_status} | **Bank Risk Tier:** ${matchedCustomer.risk_tier}`,
      `**Heuristic Risk Assessment:** **${riskLevel}** (Max Score: ${maxScore}, Flagged Txns: ${anomalies.length}/${custTxns.length}, Critical: ${criticals.length})`,
      `**Total Transaction Volume:** ${formatInr(totalSpent)} across ${custTxns.length} transaction(s)`,
      '',
    ];

    if (custTxns.length > 0) {
      lines.push('### Transaction History Summary');
      for (const t of custTxns.slice(0, 6)) {
        const merch = dataset.merchantMap.get(t.merchant_uuid)?.merchant_name || t.merchant_uuid;
        const anom = anomalies.find((a) => a.transaction.transaction_uuid === t.transaction_uuid);
        lines.push(
          `- **${t.transaction_uuid}** (${t.transaction_timestamp}) — ${formatInr(t.transaction_amount)} at ${merch} (${t.transaction_location}) • ${anom ? `⚠ Flagged: ${anom.anomalies.map((r) => r.type).join(', ')}` : 'Clean'}`
        );
      }
    }

    return {
      text: lines.join('\n'),
      mode: 'rule-based',
      links: [
        { label: `Open Full Investigation`, to: `/customer_summary?cust_id=${matchedCustomer.customer_uuid}` },
        { label: `View in UPI Graph`, to: `/upi-graph?focus=${encodeURIComponent(matchedCustomer.upi_id)}` },
      ],
    };
  }

  // 7. Customer directory / overview
  if (q.includes('customer') || q.includes('overview') || q.includes('summary') || q.includes('stats')) {
    const topRisk = analysis.customer_profiles.slice(0, 6);
    const lines = [
      `## ClearTrace Dataset Overview`,
      `- **Total Customers Analyzed:** ${analysis.kpis.total_customers}`,
      `- **Total Transactions:** ${analysis.kpis.total_transactions} (${formatInr(analysis.kpis.total_volume)})`,
      `- **Flagged Transactions:** ${analysis.kpis.flagged_transactions_count} | **Critical Cases:** ${analysis.kpis.critical_count}`,
      `- **Total Amount at Risk:** ${formatInr(analysis.kpis.total_at_risk_amount)}`,
      '',
      '### Highest-Risk Customers',
      ...topRisk.map(
        (p) =>
          `- **${p.full_name}** (${p.customer_uuid}, \`${p.upi_id}\`) — **${p.risk_level}** (Score ${p.risk_score}, ${p.anomaly_count} flagged txns)`
      ),
    ];
    return {
      text: lines.join('\n'),
      mode: 'rule-based',
      links: [
        { label: 'View Dashboard', to: '/' },
        { label: 'View History', to: '/history' },
      ],
    };
  }

  // Fallback help response
  return {
    text: [
      `I am ClearTrace's **local rule-based investigation assistant** (no external AI API required).`,
      `I could not match a specific command in "${raw}". Try one of these dataset-backed queries:`,
      `- **Show suspicious transactions**`,
      `- **List critical anomalies**`,
      `- **Show high-value transactions**`,
      `- **Find customer** by UPI ID or name (e.g., \`rahul49@oksbi\` or \`Simran Malhotra\`)`,
      `- **Explain TXN063** (or any \`TXN...\` ID)`,
      `- **Show blocked cards and frozen accounts**`,
      `- **Show dataset overview**`,
    ].join('\n'),
    mode: 'rule-based',
  };
}
