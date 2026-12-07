/**
 * ClearTrace Browser LocalStorage Service
 *
 * Replaces the legacy SQLite databases (cleartrace.db) with persistent browser storage.
 * All card blocks, account freezes, notes, flags, and chat history are strictly local
 * demonstration actions and do not affect real bank accounts.
 */

const KEYS = {
  CARD_ACTIONS: 'cleartrace_v1_card_actions',
  ACCOUNT_FREEZES: 'cleartrace_v1_account_freezes',
  NOTES: 'cleartrace_v1_investigation_notes',
  CASE_STATUS: 'cleartrace_v1_case_status',
  REVIEW_FLAGS: 'cleartrace_v1_review_flags',
  REVIEW_STATE: 'cleartrace_v1_review_state',
  ACTION_HISTORY: 'cleartrace_v1_action_history',
  CHAT_HISTORY: 'cleartrace_v1_chat_history',
  PREFERENCES: 'cleartrace_v1_preferences',
  SEEDED: 'cleartrace_v1_seeded',
};

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }
}

/**
 * Seed initial synthetic demonstration record migrated from legacy cleartrace.db
 * on first load so investigation history is populated out of the box.
 */
function ensureSeeded() {
  if (readJson(KEYS.SEEDED, false)) return;

  const existingHistory = readJson(KEYS.ACTION_HISTORY, null);
  if (!existingHistory || existingHistory.length === 0) {
    writeJson(KEYS.ACTION_HISTORY, [
      {
        id: 'SEED-INV-001',
        type: 'INVESTIGATION_LOG',
        customer_uuid: 'CUST004',
        customer_name: 'Simran Malhotra',
        txn_id: 'TXN063',
        detail: 'Initial synthetic investigation record migrated from legacy local dataset',
        timestamp: '2026-02-27 13:26:51',
      },
    ]);
  }
  writeJson(KEYS.SEEDED, true);
}

ensureSeeded();

function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function getCustomerControls(customerUuid) {
  const cards = readJson(KEYS.CARD_ACTIONS, {});
  const freezes = readJson(KEYS.ACCOUNT_FREEZES, {});
  const reviewFlags = readJson(KEYS.REVIEW_FLAGS, {});
  const reviewStates = readJson(KEYS.REVIEW_STATE, {});
  const caseStatuses = readJson(KEYS.CASE_STATUS, {});

  const custCards = cards[customerUuid] || {};
  const custFreeze = freezes[customerUuid] || null;
  const custReview = reviewStates[customerUuid] || null;
  const caseStatus = caseStatuses[customerUuid] || 'OPEN';
  const isReviewed = custReview ? Boolean(custReview.reviewed) : caseStatus === 'RESOLVED';

  return {
    credit_card_status: custCards.CREDIT?.status || 'ACTIVE',
    credit_card_reason: custCards.CREDIT?.reason || '',
    credit_card_updated_at: custCards.CREDIT?.updated_at || null,
    debit_card_status: custCards.DEBIT?.status || 'ACTIVE',
    debit_card_reason: custCards.DEBIT?.reason || '',
    debit_card_updated_at: custCards.DEBIT?.updated_at || null,
    account_status: custFreeze?.status || 'ACTIVE',
    account_reason: custFreeze?.reason || '',
    account_updated_at: custFreeze?.updated_at || null,
    flagged_for_review: Boolean(reviewFlags[customerUuid]),
    reviewed: isReviewed,
    review_reason: custReview?.reason || '',
    review_updated_at: custReview?.updated_at || null,
    case_status: caseStatus,
    updated_at:
      custReview?.updated_at ||
      custFreeze?.updated_at ||
      custCards.CREDIT?.updated_at ||
      custCards.DEBIT?.updated_at ||
      null,
  };
}

export function getAllCustomerControls() {
  const cards = readJson(KEYS.CARD_ACTIONS, {});
  const freezes = readJson(KEYS.ACCOUNT_FREEZES, {});
  const reviewFlags = readJson(KEYS.REVIEW_FLAGS, {});
  const reviewStates = readJson(KEYS.REVIEW_STATE, {});
  const caseStatuses = readJson(KEYS.CASE_STATUS, {});

  const allIds = new Set([
    ...Object.keys(cards),
    ...Object.keys(freezes),
    ...Object.keys(reviewFlags),
    ...Object.keys(reviewStates),
    ...Object.keys(caseStatuses),
  ]);

  const result = {};
  for (const id of allIds) {
    result[id] = getCustomerControls(id);
  }
  return result;
}

export function appendActionHistory(entry) {
  const history = readJson(KEYS.ACTION_HISTORY, []);
  const record = {
    id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    timestamp: nowTimestamp(),
    ...entry,
  };
  history.unshift(record);
  writeJson(KEYS.ACTION_HISTORY, history.slice(0, 200));
  return record;
}

export function getActionHistory() {
  return readJson(KEYS.ACTION_HISTORY, []);
}

export function getCustomerActionHistory(customerUuid) {
  if (!customerUuid) return [];
  const all = readJson(KEYS.ACTION_HISTORY, []);
  return all.filter((entry) => entry.customer_uuid === customerUuid);
}

export function setCardBlockStatus(customerUuid, customerName, cardType, status, reason = '') {
  const cards = readJson(KEYS.CARD_ACTIONS, {});
  if (!cards[customerUuid]) cards[customerUuid] = {};
  cards[customerUuid][cardType] = {
    status,
    reason,
    updated_at: nowTimestamp(),
  };
  writeJson(KEYS.CARD_ACTIONS, cards);

  appendActionHistory({
    type: status === 'BLOCKED' ? `BLOCK_${cardType}_CARD` : `UNBLOCK_${cardType}_CARD`,
    customer_uuid: customerUuid,
    customer_name: customerName || customerUuid,
    detail: `${cardType} card ${status.toLowerCase()} (Local Demo Action)${reason ? ` — ${reason}` : ''}`,
  });

  return getCustomerControls(customerUuid);
}

export function setAccountFreezeStatus(customerUuid, customerName, status, reason = '') {
  const freezes = readJson(KEYS.ACCOUNT_FREEZES, {});
  freezes[customerUuid] = {
    status,
    reason,
    updated_at: nowTimestamp(),
  };
  writeJson(KEYS.ACCOUNT_FREEZES, freezes);

  appendActionHistory({
    type: status === 'FROZEN' ? 'FREEZE_ACCOUNT' : 'UNFREEZE_ACCOUNT',
    customer_uuid: customerUuid,
    customer_name: customerName || customerUuid,
    detail: `Account ${status.toLowerCase()} (Local Demo Action)${reason ? ` — ${reason}` : ''}`,
  });

  return getCustomerControls(customerUuid);
}

export function toggleReviewFlag(customerUuid, customerName) {
  const flags = readJson(KEYS.REVIEW_FLAGS, {});
  const nextVal = !flags[customerUuid];
  flags[customerUuid] = nextVal;
  writeJson(KEYS.REVIEW_FLAGS, flags);

  appendActionHistory({
    type: nextVal ? 'FLAG_FOR_REVIEW' : 'CLEAR_REVIEW_FLAG',
    customer_uuid: customerUuid,
    customer_name: customerName || customerUuid,
    detail: nextVal
      ? 'Account flagged for manual review (Local Demo Action)'
      : 'Manual review flag cleared (Local Demo Action)',
  });

  return getCustomerControls(customerUuid);
}

export function setCaseStatus(customerUuid, customerName, status, reason = '') {
  const statuses = readJson(KEYS.CASE_STATUS, {});
  statuses[customerUuid] = status;
  writeJson(KEYS.CASE_STATUS, statuses);

  const reviewStates = readJson(KEYS.REVIEW_STATE, {});
  if (status === 'RESOLVED' || status === 'REVIEWED') {
    reviewStates[customerUuid] = {
      reviewed: true,
      reason: reason || 'Case marked as reviewed',
      updated_at: nowTimestamp(),
    };
    writeJson(KEYS.REVIEW_STATE, reviewStates);
  } else if (status === 'OPEN' || status === 'UNDER_REVIEW') {
    reviewStates[customerUuid] = {
      reviewed: false,
      reason: reason || `Case status changed to ${status}`,
      updated_at: nowTimestamp(),
    };
    writeJson(KEYS.REVIEW_STATE, reviewStates);
  }

  appendActionHistory({
    type: 'CASE_STATUS_UPDATE',
    customer_uuid: customerUuid,
    customer_name: customerName || customerUuid,
    detail: `Investigation status updated to ${status}${reason ? ` — ${reason}` : ''}`,
    reason,
  });

  return getCustomerControls(customerUuid);
}

export function setCustomerReviewStatus(customerUuid, customerName, reviewed, reason = '') {
  const reviewStates = readJson(KEYS.REVIEW_STATE, {});
  reviewStates[customerUuid] = {
    reviewed: Boolean(reviewed),
    reason: String(reason || '').trim(),
    updated_at: nowTimestamp(),
  };
  writeJson(KEYS.REVIEW_STATE, reviewStates);

  const statuses = readJson(KEYS.CASE_STATUS, {});
  statuses[customerUuid] = reviewed ? 'RESOLVED' : 'UNDER_REVIEW';
  writeJson(KEYS.CASE_STATUS, statuses);

  appendActionHistory({
    type: reviewed ? 'MARK_REVIEWED' : 'REOPEN_REVIEW',
    customer_uuid: customerUuid,
    customer_name: customerName || customerUuid,
    detail: reviewed
      ? `Customer marked as reviewed (Local Simulation)${reason ? ` — ${reason}` : ''}`
      : `Customer review reopened (Local Simulation)${reason ? ` — ${reason}` : ''}`,
    reason: String(reason || '').trim(),
  });

  return getCustomerControls(customerUuid);
}

export function getCustomerNotes(customerUuid) {
  const notesMap = readJson(KEYS.NOTES, {});
  return notesMap[customerUuid] || [];
}

export function addCustomerNote(customerUuid, customerName, text) {
  const clean = String(text || '').trim();
  if (!clean) return getCustomerNotes(customerUuid);

  const notesMap = readJson(KEYS.NOTES, {});
  const list = notesMap[customerUuid] || [];
  const note = {
    id: `NOTE-${Date.now()}`,
    text: clean,
    author: 'Officer D. Jadhav',
    created_at: nowTimestamp(),
  };
  list.unshift(note);
  notesMap[customerUuid] = list;
  writeJson(KEYS.NOTES, notesMap);

  appendActionHistory({
    type: 'INVESTIGATION_NOTE',
    customer_uuid: customerUuid,
    customer_name: customerName || customerUuid,
    detail: `Added investigation note: "${clean.slice(0, 80)}${clean.length > 80 ? '...' : ''}"`,
  });

  return list;
}

export function deleteCustomerNote(customerUuid, noteId) {
  const notesMap = readJson(KEYS.NOTES, {});
  const list = (notesMap[customerUuid] || []).filter((n) => n.id !== noteId);
  notesMap[customerUuid] = list;
  writeJson(KEYS.NOTES, notesMap);
  return list;
}

export function getChatHistory() {
  return readJson(KEYS.CHAT_HISTORY, null);
}

export function saveChatHistory(messages) {
  writeJson(KEYS.CHAT_HISTORY, (messages || []).slice(-60));
}

export function clearChatHistory() {
  try {
    window.localStorage.removeItem(KEYS.CHAT_HISTORY);
  } catch {
    // ignore
  }
}

export function getPreferences() {
  return readJson(KEYS.PREFERENCES, {});
}

export function savePreferences(prefs) {
  const current = getPreferences();
  writeJson(KEYS.PREFERENCES, { ...current, ...prefs });
}
