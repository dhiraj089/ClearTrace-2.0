/**
 * Centralized local data service for ClearTrace.
 * Loads synthetic demonstration datasets from static JSON files in /public/data/.
 * All pages share the same cached data promise for consistency.
 */

let datasetPromise = null;

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${url} (${res.status})`);
  }
  return res.json();
}

export async function loadDataset() {
  if (!datasetPromise) {
    datasetPromise = Promise.all([
      fetchJson('/data/customers.json'),
      fetchJson('/data/merchants.json'),
      fetchJson('/data/transactions.json'),
      fetchJson('/data/cheques.json'),
    ])
      .then(([customers, merchants, transactions, cheques]) => {
        const customerMap = new Map();
        const customerByUpi = new Map();
        for (const c of customers) {
          customerMap.set(c.customer_uuid, c);
          if (c.upi_id) {
            customerByUpi.set(c.upi_id.toLowerCase(), c);
          }
        }

        const merchantMap = new Map();
        const merchantByUpi = new Map();
        for (const m of merchants) {
          merchantMap.set(m.merchant_uuid, m);
          if (m.merchant_upi_id) {
            merchantByUpi.set(m.merchant_upi_id.toLowerCase(), m);
          }
        }

        const txnsByCustomer = new Map();
        const transactionMap = new Map();
        for (const t of transactions) {
          transactionMap.set(t.transaction_uuid, t);
          if (!txnsByCustomer.has(t.customer_uuid)) {
            txnsByCustomer.set(t.customer_uuid, []);
          }
          txnsByCustomer.get(t.customer_uuid).push(t);
        }

        return {
          customers,
          merchants,
          transactions,
          cheques,
          customerMap,
          customerByUpi,
          merchantMap,
          merchantByUpi,
          txnsByCustomer,
          transactionMap,
        };
      })
      .catch((err) => {
        datasetPromise = null;
        throw err;
      });
  }
  return datasetPromise;
}

export function clearDatasetCache() {
  datasetPromise = null;
}

export async function getCustomers() {
  const ds = await loadDataset();
  return ds.customers;
}

export async function getMerchants() {
  const ds = await loadDataset();
  return ds.merchants;
}

export async function getTransactions() {
  const ds = await loadDataset();
  return ds.transactions;
}

export async function getCheques() {
  const ds = await loadDataset();
  return ds.cheques;
}

export async function findCustomer(query) {
  const ds = await loadDataset();
  if (!query) return null;
  const q = String(query).trim();
  const qLower = q.toLowerCase();

  if (ds.customerMap.has(q.toUpperCase())) {
    return ds.customerMap.get(q.toUpperCase());
  }
  if (ds.customerByUpi.has(qLower)) {
    return ds.customerByUpi.get(qLower);
  }
  return (
    ds.customers.find(
      (c) =>
        c.customer_uuid.toLowerCase() === qLower ||
        c.upi_id.toLowerCase().includes(qLower) ||
        c.full_name.toLowerCase().includes(qLower)
    ) || null
  );
}
