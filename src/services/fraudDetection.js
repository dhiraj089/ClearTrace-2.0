/**
 * ClearTrace Deterministic Rule-Based Fraud & Anomaly Detection Engine
 *
 * Migrated directly from the legacy Flask backend (app.py).
 * This is a deterministic rule-based heuristic engine (NOT a trained ML model).
 *
 * Six deterministic anomaly rules:
 *   1. DEVICE_MISMATCH    (HIGH,     heuristic weight: 3) — transaction device != registered device
 *   2. IP_MISMATCH        (MEDIUM,   heuristic weight: 2) — transaction IP != registered IP
 *   3. HIGH_AMOUNT        (HIGH,     heuristic weight: 3) — transaction amount > ₹50,000
 *   4. EXCEEDS_BALANCE    (CRITICAL, heuristic weight: 4) — transaction amount > customer account balance
 *   5. LOCATION_MISMATCH  (MEDIUM,   heuristic weight: 2) — transaction city != customer home branch city
 *   6. RAPID_TRANSACTION  (HIGH,     heuristic weight: 3) — consecutive customer txns >0s and <300s apart
 *
 * Heuristic Risk Level thresholds (based on max single-transaction heuristic score):
 *   >= 6 -> CRITICAL
 *   >= 4 -> HIGH
 *   >= 2 -> MEDIUM
 *   <  2 -> LOW
 */

export const SEVERITY_WEIGHTS = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

export const HIGH_AMOUNT_THRESHOLD = 50000;
export const RAPID_TXN_WINDOW_SECONDS = 300;

export const FRAUD_RULES_CATALOG = [
  {
    code: 'DEVICE_MISMATCH',
    label: 'Device Mismatch',
    severity: 'HIGH',
    weight: SEVERITY_WEIGHTS.HIGH,
    description: 'Transaction device ID differs from customer registered device ID.',
  },
  {
    code: 'IP_MISMATCH',
    label: 'IP Address Mismatch',
    severity: 'MEDIUM',
    weight: SEVERITY_WEIGHTS.MEDIUM,
    description: 'Transaction IP address differs from customer registered IP address.',
  },
  {
    code: 'HIGH_AMOUNT',
    label: 'High Value (> ₹50,000)',
    severity: 'HIGH',
    weight: SEVERITY_WEIGHTS.HIGH,
    description: 'Transaction amount strictly exceeds ₹50,000.',
  },
  {
    code: 'EXCEEDS_BALANCE',
    label: 'Exceeds Account Balance',
    severity: 'CRITICAL',
    weight: SEVERITY_WEIGHTS.CRITICAL,
    description: 'Transaction amount exceeds the customer available account balance.',
  },
  {
    code: 'LOCATION_MISMATCH',
    label: 'Location Mismatch',
    severity: 'MEDIUM',
    weight: SEVERITY_WEIGHTS.MEDIUM,
    description: 'Transaction location differs from customer home branch city.',
  },
  {
    code: 'RAPID_TRANSACTION',
    label: 'Rapid-Fire Transactions (< 5 min)',
    severity: 'HIGH',
    weight: SEVERITY_WEIGHTS.HIGH,
    description: 'Consecutive customer transactions occurring less than 300 seconds apart.',
  },
];

function formatInr(amount) {
  return Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function parseTimestampMs(ts) {
  if (!ts) return NaN;
  // Dataset timestamps are "YYYY-MM-DD HH:MM:SS"
  const normalized = String(ts).trim().replace(' ', 'T');
  return Date.parse(normalized);
}

/**
 * Evaluate all 6 deterministic rules for a single customer's transactions.
 */
export function detectCustomerAnomalies(customer, customerTransactions, merchantMap) {
  if (!customer || !customerTransactions || customerTransactions.length === 0) {
    return [];
  }

  const anomaliesByTxnId = new Map();
  const homeCity = customer.home_branch
    ? String(customer.home_branch).trim().split(/\s+/)[0]
    : '';
  const accountBalance = Number(customer.account_balance || 0);

  for (const txn of customerTransactions) {
    const txnAnomalies = [];

    // Rule 1: Device mismatch
    const txnDevice = String(txn.customer_device_id || '');
    const regDevice = String(customer.registered_device_id || '');
    if (txnDevice !== regDevice) {
      const regModel = customer.registered_device_model ? ` (${customer.registered_device_model})` : '';
      const obsModel = txn.customer_device_model ? ` (${txn.customer_device_model})` : '';
      txnAnomalies.push({
        type: 'DEVICE_MISMATCH',
        label: 'Device Mismatch',
        severity: 'HIGH',
        weight: SEVERITY_WEIGHTS.HIGH,
        expected_value: `${regDevice}${regModel}`,
        observed_value: `${txnDevice}${obsModel}`,
        explanation: 'Transaction originated from a device ID that does not match the customer\'s registered baseline device.',
        detail: `Transaction device '${txnDevice}' differs from registered device '${regDevice}'`,
      });
    }

    // Rule 2: IP address mismatch
    const txnIp = String(txn.customer_ip_address || '');
    const regIp = String(customer.registered_ip_address || '');
    if (txnIp !== regIp) {
      txnAnomalies.push({
        type: 'IP_MISMATCH',
        label: 'IP Address Mismatch',
        severity: 'MEDIUM',
        weight: SEVERITY_WEIGHTS.MEDIUM,
        expected_value: regIp || 'Registered IP',
        observed_value: txnIp || 'Unknown IP',
        explanation: 'Transaction network IP address differs from the customer\'s registered baseline IP address.',
        detail: `Transaction IP '${txnIp}' differs from registered IP '${regIp}'`,
      });
    }

    // Rule 3: High amount (> ₹50,000)
    const amt = Number(txn.transaction_amount || 0);
    if (amt > HIGH_AMOUNT_THRESHOLD) {
      txnAnomalies.push({
        type: 'HIGH_AMOUNT',
        label: 'High-Value Transaction',
        severity: 'HIGH',
        weight: SEVERITY_WEIGHTS.HIGH,
        expected_value: `<= ₹${formatInr(HIGH_AMOUNT_THRESHOLD)}`,
        observed_value: `₹${formatInr(amt)}`,
        explanation: `Transaction value exceeds the ₹${formatInr(HIGH_AMOUNT_THRESHOLD)} high-value monitoring threshold.`,
        detail: `Transaction amount ₹${formatInr(amt)} exceeds ₹50,000 threshold`,
      });
    }

    // Rule 4: Amount exceeds available balance
    if (amt > accountBalance) {
      txnAnomalies.push({
        type: 'EXCEEDS_BALANCE',
        label: 'Amount Exceeding Balance',
        severity: 'CRITICAL',
        weight: SEVERITY_WEIGHTS.CRITICAL,
        expected_value: `<= ₹${formatInr(accountBalance)} (Account Balance)`,
        observed_value: `₹${formatInr(amt)}`,
        explanation: 'Transaction amount is strictly greater than the customer\'s recorded account balance.',
        detail: `Transaction ₹${formatInr(amt)} exceeds account balance ₹${formatInr(accountBalance)}`,
      });
    }

    // Rule 5: Location mismatch
    const txnLoc = String(txn.transaction_location || '').trim();
    if (homeCity && txnLoc && homeCity.toLowerCase() !== txnLoc.toLowerCase()) {
      txnAnomalies.push({
        type: 'LOCATION_MISMATCH',
        label: 'Location Mismatch',
        severity: 'MEDIUM',
        weight: SEVERITY_WEIGHTS.MEDIUM,
        expected_value: customer.home_branch ? `${homeCity} (${customer.home_branch})` : homeCity,
        observed_value: txnLoc,
        explanation: 'Transaction city does not match the customer\'s registered home branch city.',
        detail: `Transaction in '${txnLoc}' but customer branch is in '${homeCity}'`,
      });
    }

    if (txnAnomalies.length > 0) {
      const merchant = merchantMap?.get(txn.merchant_uuid);
      const merchantName = merchant ? merchant.merchant_name : 'Unknown';
      const riskScore = txnAnomalies.reduce(
        (sum, a) => sum + (SEVERITY_WEIGHTS[a.severity] || 1),
        0
      );

      anomaliesByTxnId.set(txn.transaction_uuid, {
        transaction: { ...txn, merchant_name: merchantName },
        merchant_name: merchantName,
        anomalies: txnAnomalies,
        risk_score: riskScore,
      });
    }
  }

  // Rule 6: Rapid-fire transactions (< 5 minutes apart)
  if (customerTransactions.length >= 2) {
    const sorted = [...customerTransactions].sort((a, b) =>
      String(a.transaction_timestamp || '').localeCompare(String(b.transaction_timestamp || ''))
    );

    for (let i = 1; i < sorted.length; i++) {
      const t1 = parseTimestampMs(sorted[i - 1].transaction_timestamp);
      const t2 = parseTimestampMs(sorted[i].transaction_timestamp);
      if (Number.isNaN(t1) || Number.isNaN(t2)) continue;

      const diffSeconds = (t2 - t1) / 1000;
      if (diffSeconds > 0 && diffSeconds < RAPID_TXN_WINDOW_SECONDS) {
        const prevTxnId = sorted[i - 1].transaction_uuid;
        const rapidAnomaly = {
          type: 'RAPID_TRANSACTION',
          label: 'Rapid Transactions',
          severity: 'HIGH',
          weight: SEVERITY_WEIGHTS.HIGH,
          expected_value: `>= ${RAPID_TXN_WINDOW_SECONDS}s interval`,
          observed_value: `${Math.floor(diffSeconds)}s after ${prevTxnId}`,
          explanation: `Consecutive customer transaction occurred within ${RAPID_TXN_WINDOW_SECONDS} seconds of the prior transaction (${prevTxnId}).`,
          detail: `Transaction occurred ${Math.floor(diffSeconds)}s after previous transaction (threshold: ${RAPID_TXN_WINDOW_SECONDS}s)`,
        };

        const txn = sorted[i];
        const existing = anomaliesByTxnId.get(txn.transaction_uuid);
        if (existing) {
          existing.anomalies.push(rapidAnomaly);
          existing.risk_score += SEVERITY_WEIGHTS.HIGH;
        } else {
          const merchant = merchantMap?.get(txn.merchant_uuid);
          const merchantName = merchant ? merchant.merchant_name : 'Unknown';
          anomaliesByTxnId.set(txn.transaction_uuid, {
            transaction: { ...txn, merchant_name: merchantName },
            merchant_name: merchantName,
            anomalies: [rapidAnomaly],
            risk_score: SEVERITY_WEIGHTS.HIGH,
          });
        }
      }
    }
  }

  // Enrich each flagged transaction with its highest severity & summary detail
  const results = Array.from(anomaliesByTxnId.values()).map((entry) => {
    const severities = entry.anomalies.map((a) => a.severity);
    let highestSeverity = 'LOW';
    if (severities.includes('CRITICAL') || entry.risk_score >= 6) {
      highestSeverity = 'CRITICAL';
    } else if (severities.includes('HIGH') || entry.risk_score >= 4) {
      highestSeverity = 'HIGH';
    } else if (severities.includes('MEDIUM') || entry.risk_score >= 2) {
      highestSeverity = 'MEDIUM';
    }

    return {
      ...entry,
      severity: highestSeverity,
      detail: entry.anomalies.map((a) => a.detail).join(' • '),
    };
  });

  // Sort by heuristic risk_score descending
  results.sort((a, b) => b.risk_score - a.risk_score);
  return results;
}

/**
 * Transparent, deterministic heuristic risk score (0–100) for a customer.
 * Explicitly NOT a machine learning probability.
 *
 * Formula:
 *   - Severity Component (0–60):  min(60, round(maxTxnWeightedScore * 7.5))
 *     where each triggered rule on a transaction contributes:
 *     CRITICAL = 4, HIGH = 3, MEDIUM = 2, LOW = 1.
 *   - Frequency Component (0–25): min(25, round((flaggedTxns / totalTxns) * 40))
 *   - Rule Breadth Component (0–15): min(15, uniqueRuleTypesTriggered * 3)
 *   Total = min(100, Severity + Frequency + Breadth), or 0 when no anomalies exist.
 */
export function computeCustomerHeuristicScore(anomalies, totalTxns) {
  const flaggedCount = anomalies ? anomalies.length : 0;
  const txnCount = Math.max(0, Number(totalTxns || 0));

  if (flaggedCount === 0 || txnCount === 0) {
    return {
      score: 0,
      max_txn_score: 0,
      severity_component: 0,
      frequency_component: 0,
      breadth_component: 0,
      flagged_count: 0,
      total_txns: txnCount,
      flagged_ratio: 0,
      unique_rule_count: 0,
      formula_summary:
        'Score = min(100, Peak Severity [0–60] + Flagged Frequency [0–25] + Rule Breadth [0–15]). Deterministic rule-based heuristic, not an ML probability.',
    };
  }

  const maxTxnScore = Math.max(...anomalies.map((a) => a.risk_score || 0));
  const uniqueRules = new Set(anomalies.flatMap((a) => (a.anomalies || []).map((r) => r.type)));
  const uniqueRuleCount = uniqueRules.size;
  const flaggedRatio = flaggedCount / txnCount;

  const severityComponent = Math.min(60, Math.round(maxTxnScore * 7.5));
  const frequencyComponent = Math.min(25, Math.round(flaggedRatio * 40));
  const breadthComponent = Math.min(15, uniqueRuleCount * 3);
  const total = Math.min(100, severityComponent + frequencyComponent + breadthComponent);

  return {
    score: total,
    max_txn_score: maxTxnScore,
    severity_component: severityComponent,
    frequency_component: frequencyComponent,
    breadth_component: breadthComponent,
    flagged_count: flaggedCount,
    total_txns: txnCount,
    flagged_ratio: Math.round(flaggedRatio * 1000) / 10,
    unique_rule_count: uniqueRuleCount,
    formula_summary:
      'Score = min(100, Peak Severity [0–60] + Flagged Frequency [0–25] + Rule Breadth [0–15]). Deterministic rule-based heuristic, not an ML probability.',
  };
}

/**
 * Compute overall customer heuristic risk level from anomaly entries.
 */
export function getRiskLevel(anomalies) {
  if (!anomalies || anomalies.length === 0) return 'LOW';
  const maxScore = Math.max(...anomalies.map((a) => a.risk_score || 0));
  if (maxScore >= 6) return 'CRITICAL';
  if (maxScore >= 4) return 'HIGH';
  if (maxScore >= 2) return 'MEDIUM';
  return 'LOW';
}

/**
 * Extract critical anomalies (fixing the legacy backend bug where `a.severity` was undefined).
 * A transaction anomaly record is critical if any rule triggered with CRITICAL severity
 * (e.g. EXCEEDS_BALANCE) OR its combined heuristic risk_score >= 6.
 */
export function getCriticalAnomalies(anomalies) {
  if (!anomalies || anomalies.length === 0) return [];
  return anomalies.filter(
    (entry) =>
      entry.severity === 'CRITICAL' ||
      entry.risk_score >= 6 ||
      entry.anomalies.some((rule) => rule.severity === 'CRITICAL')
  );
}

/**
 * Analyze the full dataset across all customers and transactions.
 */
export function analyzeAllCustomers(dataset) {
  const { customers, transactions, merchantMap, txnsByCustomer } = dataset;

  const customerProfiles = [];
  const anomalyTypeCounts = {};
  const riskCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const flaggedTransactions = [];
  const flaggedTxnMap = new Map();

  let totalAtRiskAmount = 0;
  let criticalRiskCases = 0;

  for (const cust of customers) {
    const custTxns = txnsByCustomer.get(cust.customer_uuid) || [];
    if (custTxns.length === 0) continue;

    const anomalies = detectCustomerAnomalies(cust, custTxns, merchantMap);
    const riskLevel = getRiskLevel(anomalies);
    const maxRisk = anomalies.length > 0 ? Math.max(...anomalies.map((a) => a.risk_score)) : 0;

    // Location frequency
    const locCounts = {};
    const modeCounts = {};
    const appCounts = {};
    let totalAmt = 0;
    let maxAmt = 0;
    let successCount = 0;
    let failedCount = 0;

    for (const t of custTxns) {
      if (t.transaction_location) {
        locCounts[t.transaction_location] = (locCounts[t.transaction_location] || 0) + 1;
      }
      if (t.transaction_mode) {
        modeCounts[t.transaction_mode] = (modeCounts[t.transaction_mode] || 0) + 1;
      }
      if (t.customer_upi_app) {
        appCounts[t.customer_upi_app] = (appCounts[t.customer_upi_app] || 0) + 1;
      }
      const amt = Number(t.transaction_amount || 0);
      totalAmt += amt;
      if (amt > maxAmt) maxAmt = amt;
      if (t.transaction_status === 'SUCCESS') successCount++;
      if (t.transaction_status === 'FAILED' || t.transaction_status === 'DECLINED') failedCount++;
    }

    const sortedLocs = Object.entries(locCounts).sort((a, b) => b[1] - a[1]);
    const primaryLocation = sortedLocs.length > 0 ? sortedLocs[0][0] : cust.city || 'Unknown';

    // Behaviour tags
    const allRuleTypes = new Set(anomalies.flatMap((a) => a.anomalies.map((r) => r.type)));
    const behaviour = [];
    if (maxRisk >= 6) behaviour.push('CRITICAL_RISK');
    else if (maxRisk >= 4) behaviour.push('HIGH_RISK');
    if (allRuleTypes.has('DEVICE_MISMATCH')) behaviour.push('DEVICE_ANOMALY');
    if (allRuleTypes.has('IP_MISMATCH')) behaviour.push('IP_ANOMALY');
    if (allRuleTypes.has('LOCATION_MISMATCH')) behaviour.push('LOCATION_ANOMALY');
    if (allRuleTypes.has('HIGH_AMOUNT')) behaviour.push('LARGE_TXNS');
    if (allRuleTypes.has('RAPID_TRANSACTION')) behaviour.push('RAPID_TXNS');
    if (allRuleTypes.has('EXCEEDS_BALANCE')) behaviour.push('BALANCE_EXCEEDED');
    if (failedCount > 2) behaviour.push('MULTIPLE_FAILURES');
    if (behaviour.length === 0) behaviour.push('NORMAL');

    // Global anomaly type counts & flagged transactions
    for (const entry of anomalies) {
      flaggedTxnMap.set(entry.transaction.transaction_uuid, entry);
      flaggedTransactions.push({
        ...entry,
        customer_uuid: cust.customer_uuid,
        customer_name: cust.full_name,
        customer_upi: cust.upi_id,
      });
      for (const rule of entry.anomalies) {
        anomalyTypeCounts[rule.type] = (anomalyTypeCounts[rule.type] || 0) + 1;
      }
    }

    riskCounts[riskLevel] = (riskCounts[riskLevel] || 0) + 1;
    if ((riskLevel === 'CRITICAL' || riskLevel === 'HIGH') && anomalies.length > 0) {
      totalAtRiskAmount += anomalies.reduce(
        (sum, a) => sum + Number(a.transaction.transaction_amount || 0),
        0
      );
    }
    if (riskLevel === 'CRITICAL') {
      criticalRiskCases++;
    }

    const uniqueMerchantIds = [...new Set(custTxns.map((t) => t.merchant_uuid).filter(Boolean))];
    const topMerchants = uniqueMerchantIds
      .slice(0, 3)
      .map((mid) => merchantMap.get(mid)?.merchant_name || mid);

    const suspiciousAmt = anomalies.reduce(
      (sum, a) => sum + Number(a.transaction.transaction_amount || 0),
      0
    );
    const heuristicBreakdown = computeCustomerHeuristicScore(anomalies, custTxns.length);

    customerProfiles.push({
      customer_uuid: cust.customer_uuid,
      full_name: cust.full_name,
      upi_id: cust.upi_id,
      bank_name: cust.bank_name,
      home_branch: cust.home_branch,
      city: cust.city,
      state: cust.state,
      account_number: cust.account_number,
      email: cust.email,
      phone: cust.registered_phone_number,
      occupation: cust.occupation,
      risk_tier: cust.risk_tier,
      kyc_status: cust.kyc_status,
      account_balance: Number(cust.account_balance || 0),
      risk_level: riskLevel,
      risk_score: maxRisk,
      heuristic_score: heuristicBreakdown.score,
      anomaly_count: anomalies.length,
      critical_count: getCriticalAnomalies(anomalies).length,
      txn_count: custTxns.length,
      total_amount: Math.round(totalAmt * 100) / 100,
      suspicious_amount: Math.round(suspiciousAmt * 100) / 100,
      avg_amount: Math.round((totalAmt / custTxns.length) * 100) / 100,
      max_amount: Math.round(maxAmt * 100) / 100,
      success_count: successCount,
      failed_count: failedCount,
      primary_location: primaryLocation,
      all_locations: Object.fromEntries(sortedLocs.slice(0, 3)),
      transaction_modes: modeCounts,
      upi_apps: appCounts,
      behaviour_tags: behaviour,
      top_merchants: topMerchants,
    });
  }

  customerProfiles.sort((a, b) => b.risk_score - a.risk_score || b.anomaly_count - a.anomaly_count);
  flaggedTransactions.sort((a, b) => b.risk_score - a.risk_score);

  // Enriched transaction table with anomaly metadata attached
  const allEnrichedTransactions = transactions
    .map((t) => {
      const cust = dataset.customerMap.get(t.customer_uuid);
      const merch = merchantMap.get(t.merchant_uuid);
      const anomEntry = flaggedTxnMap.get(t.transaction_uuid) || null;
      return {
        ...t,
        customer_name: cust ? cust.full_name : t.customer_uuid,
        customer_upi: cust ? cust.upi_id : '',
        bank_name: cust ? cust.bank_name : '',
        merchant_name: merch ? merch.merchant_name : t.merchant_uuid,
        is_flagged: Boolean(anomEntry),
        risk_score: anomEntry ? anomEntry.risk_score : 0,
        severity: anomEntry ? anomEntry.severity : 'NORMAL',
        triggered_rules: anomEntry ? anomEntry.anomalies : [],
        flag_summary: anomEntry ? anomEntry.detail : '',
      };
    })
    .sort((a, b) => String(b.transaction_timestamp).localeCompare(String(a.transaction_timestamp)));

  const totalVolume = transactions.reduce((sum, t) => sum + Number(t.transaction_amount || 0), 0);

  return {
    kpis: {
      total_transactions: transactions.length,
      total_volume: Math.round(totalVolume * 100) / 100,
      flagged_transactions_count: flaggedTransactions.length,
      flagged_customers_count: customerProfiles.filter((p) => p.anomaly_count > 0).length,
      critical_count: riskCounts.CRITICAL,
      high_count: riskCounts.HIGH,
      medium_count: riskCounts.MEDIUM,
      low_count: riskCounts.LOW,
      critical_risk_cases: criticalRiskCases,
      total_at_risk_amount: Math.round(totalAtRiskAmount * 100) / 100,
      total_customers: customerProfiles.length,
    },
    anomaly_type_distribution: anomalyTypeCounts,
    risk_distribution: riskCounts,
    customer_profiles: customerProfiles,
    flagged_transactions: flaggedTransactions,
    all_enriched_transactions: allEnrichedTransactions,
  };
}

/**
 * Generate a deterministic, rule-based investigation summary (replaces legacy Gemini API text).
 */
export function buildRuleBasedAssessment(customer, transactions, anomalies, riskLevel) {
  const totalTxns = transactions.length;
  const flaggedCount = anomalies.length;
  const criticalList = getCriticalAnomalies(anomalies);
  const maxScore = anomalies.length > 0 ? Math.max(...anomalies.map((a) => a.risk_score)) : 0;

  if (flaggedCount === 0) {
    return [
      `### Deterministic Rule-Based Assessment`,
      `**Customer:** ${customer.full_name} (${customer.customer_uuid}) | **UPI:** ${customer.upi_id}`,
      `**Overall Heuristic Risk Level:** ${riskLevel} (Score: 0 / 10)`,
      ``,
      `All **${totalTxns} transactions** for this account passed the six deterministic anomaly checks (device match, IP match, ₹50,000 threshold, balance sufficiency, home-branch location match, and 5-minute rapid-fire velocity). No suspicious indicators were detected in the local demonstration dataset.`,
    ].join('\n');
  }

  const ruleFrequency = {};
  for (const entry of anomalies) {
    for (const rule of entry.anomalies) {
      ruleFrequency[rule.type] = (ruleFrequency[rule.type] || 0) + 1;
    }
  }

  const ruleSummaryLines = Object.entries(ruleFrequency)
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => `- **${type.replace(/_/g, ' ')}:** triggered ${count} time(s)`);

  const topFindings = anomalies.slice(0, 3).map(
    (a) =>
      `- **${a.transaction.transaction_uuid}** (₹${formatInr(a.transaction.transaction_amount)} at ${a.merchant_name}, Heuristic Score ${a.risk_score}): ${a.detail}`
  );

  const recommendedActions =
    riskLevel === 'CRITICAL'
      ? 'Immediate review recommended. Use the local demonstration controls below to simulate blocking cards or freezing the account while documenting investigation notes.'
      : riskLevel === 'HIGH'
        ? 'Secondary review recommended. Verify device, IP, and transaction location anomalies with the customer.'
        : 'Monitor account activity and review medium-severity anomalies during standard audit cycles.';

  return [
    `### Deterministic Rule-Based Assessment`,
    `**Customer:** ${customer.full_name} (${customer.customer_uuid}) | **UPI:** ${customer.upi_id}`,
    `**Overall Heuristic Risk Level:** ${riskLevel} (Max Transaction Heuristic Score: ${maxScore})`,
    `**Summary:** ${flaggedCount} of ${totalTxns} transactions triggered one or more anomaly rules (${criticalList.length} critical).`,
    ``,
    `### Triggered Rules Breakdown`,
    ...ruleSummaryLines,
    ``,
    `### Highest-Risk Transactions`,
    ...topFindings,
    ``,
    `### Recommended Next Steps (Demonstration Mode)`,
    recommendedActions,
  ].join('\n');
}

/**
 * Build a structured, deterministic investigation summary incorporating
 * customer profile, transaction metrics, triggered rules, and local actions.
 * Explicitly rule-based (not generated by an AI/LLM).
 */
export function buildCustomerInvestigationSummary({
  customer,
  transactions = [],
  anomalies = [],
  riskLevel = 'LOW',
  heuristicBreakdown = null,
  controls = null,
  notes = [],
  customerActions = [],
}) {
  const totalTxns = transactions.length;
  const flaggedCount = anomalies.length;
  const totalAmount = transactions.reduce((s, t) => s + Number(t.transaction_amount || 0), 0);
  const suspiciousAmount = anomalies.reduce(
    (s, a) => s + Number(a.transaction?.transaction_amount || 0),
    0
  );
  const criticalCount = getCriticalAnomalies(anomalies).length;

  const ruleCounts = {};
  for (const entry of anomalies) {
    for (const rule of entry.anomalies || []) {
      ruleCounts[rule.type] = (ruleCounts[rule.type] || 0) + 1;
    }
  }

  const triggeredRuleList = FRAUD_RULES_CATALOG.filter((r) => ruleCounts[r.code] > 0).map((r) => ({
    code: r.code,
    label: r.label,
    severity: r.severity,
    count: ruleCounts[r.code],
  }));

  // Overview sentence
  const overview =
    flaggedCount === 0
      ? `${customer.full_name} (${customer.customer_uuid}, ${customer.bank_name}) has ${totalTxns} analyzed transaction(s) totaling ₹${formatInr(totalAmount)}. None of the six deterministic fraud detection rules were triggered; current heuristic risk is ${riskLevel} (${heuristicBreakdown?.score ?? 0}/100).`
      : `${customer.full_name} (${customer.customer_uuid}, ${customer.bank_name}) has ${flaggedCount} flagged transaction(s) out of ${totalTxns} analyzed (${Math.round((flaggedCount / Math.max(1, totalTxns)) * 100)}%), representing ₹${formatInr(suspiciousAmount)} in suspicious volume out of ₹${formatInr(totalAmount)} total. Overall heuristic risk is ${riskLevel} (${heuristicBreakdown?.score ?? 0}/100) with ${criticalCount} critical-severity flagged transaction(s).`;

  // Recorded local actions summary
  const activeControls = [];
  if (controls?.credit_card_status === 'BLOCKED') activeControls.push('Credit card simulated as BLOCKED');
  if (controls?.debit_card_status === 'BLOCKED') activeControls.push('Debit card simulated as BLOCKED');
  if (controls?.account_status === 'FROZEN') activeControls.push('Account simulated as FROZEN');
  if (controls?.reviewed) activeControls.push('Customer marked as REVIEWED');

  const actionsSummary =
    activeControls.length > 0 || customerActions.length > 0 || notes.length > 0
      ? `${activeControls.length > 0 ? activeControls.join('; ') + '. ' : ''}${customerActions.length} recorded local action(s) and ${notes.length} officer note(s) stored in browser storage.`
      : 'No local simulated actions or investigation notes have been recorded for this customer yet.';

  // Deterministic suggested review steps based strictly on observed evidence
  const suggestedSteps = [];
  if (ruleCounts.EXCEEDS_BALANCE) {
    suggestedSteps.push(
      `Inspect the ${ruleCounts.EXCEEDS_BALANCE} balance-exceeding transaction(s) against the recorded account balance of ₹${formatInr(customer.account_balance)} to verify authorization and overdraft handling.`
    );
  }
  if (ruleCounts.DEVICE_MISMATCH || ruleCounts.IP_MISMATCH) {
    suggestedSteps.push(
      `Verify potential account takeover indicators: compare observed transaction device/IP telemetry against registered device ${customer.registered_device_id} and IP ${customer.registered_ip_address}.`
    );
  }
  if (ruleCounts.RAPID_TRANSACTION) {
    suggestedSteps.push(
      `Review the ${ruleCounts.RAPID_TRANSACTION} rapid-fire transaction event(s) (< 5 min apart) in the chronological timeline to check for automated or repeated debit attempts.`
    );
  }
  if (ruleCounts.HIGH_AMOUNT) {
    suggestedSteps.push(
      `Validate beneficiary merchants for the ${ruleCounts.HIGH_AMOUNT} high-value transaction(s) exceeding ₹50,000 using the Transaction Network graph.`
    );
  }
  if (ruleCounts.LOCATION_MISMATCH) {
    suggestedSteps.push(
      `Confirm whether out-of-city activity away from ${customer.home_branch || customer.city} aligns with expected travel or merchant settlement routing.`
    );
  }
  if ((riskLevel === 'CRITICAL' || riskLevel === 'HIGH') && controls?.account_status !== 'FROZEN' && controls?.credit_card_status !== 'BLOCKED') {
    suggestedSteps.push(
      'Consider applying a local simulated card block or account freeze while documenting findings in officer investigation notes.'
    );
  }
  if (flaggedCount === 0) {
    suggestedSteps.push(
      'No anomaly indicators triggered. You may mark this customer as reviewed after routine verification.'
    );
  } else if (!controls?.reviewed) {
    suggestedSteps.push(
      'Once all flagged transactions and network links are verified, record an officer note and mark the customer as reviewed.'
    );
  }

  return {
    overview,
    actions_summary: actionsSummary,
    triggered_rules: triggeredRuleList,
    suggested_steps: suggestedSteps,
    total_amount: Math.round(totalAmount * 100) / 100,
    suspicious_amount: Math.round(suspiciousAmount * 100) / 100,
    critical_count: criticalCount,
    disclaimer:
      'Deterministic rule-based summary generated from local synthetic dataset values and browser-stored actions. Not produced by an LLM or trained AI model. Suspicious indicators require investigator verification and do not constitute confirmed fraud.',
  };
}
