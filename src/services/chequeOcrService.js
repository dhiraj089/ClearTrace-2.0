/**
 * ClearTrace Browser-Side Cheque OCR Service
 *
 * Uses Tesseract.js to perform client-side optical character recognition directly
 * in the browser without any Python/Flask backend or external API keys.
 *
 * Strict integrity rules:
 * - Never fabricates missing fields: unrecognized values remain empty ("").
 * - Clearly distinguishes OCR extraction from real banking fraud verification.
 */

import Tesseract from 'tesseract.js';
import { loadDataset } from './dataService.js';

const KNOWN_BANKS = [
  'Kotak Mahindra Bank',
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Punjab National Bank',
  'Bank of Baroda',
  'Canara Bank',
  'IndusInd Bank',
  'Federal Bank',
  'Union Bank of India',
  'Yes Bank',
];

function cleanLine(str) {
  return String(str || '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse raw OCR text into structured cheque fields.
 * Any field not confidently detected is returned as "" (unrecognized).
 */
export function parseChequeText(rawText) {
  const text = String(rawText || '');
  const lines = text
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  // 1. Bank Name
  let bank_name = '';
  const lowerText = text.toLowerCase();
  for (const bank of KNOWN_BANKS) {
    if (lowerText.includes(bank.toLowerCase())) {
      bank_name = bank;
      break;
    }
  }
  if (!bank_name) {
    const bankLine = lines.find((l) => /\bbank\b/i.test(l) && l.length <= 50);
    if (bankLine) bank_name = bankLine;
  }

  // 2. Cheque Number (CHQxxxxxx or labeled Cheque No)
  let cheque_number = '';
  const chqMatch = text.match(/\bCHQ\s*[0-9O]{4,10}\b/i);
  if (chqMatch) {
    cheque_number = chqMatch[0].replace(/\s+/g, '').replace(/O/g, '0').toUpperCase();
  } else {
    const labeledChq = text.match(/cheque\s*(?:no|num|number|#)?\s*[:.-]?\s*([A-Z0-9]{5,12})/i);
    if (labeledChq) cheque_number = labeledChq[1].trim();
  }

  // 3. Date (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY)
  let date = '';
  const isoDate = text.match(/\b(20\d{2}[-/]\d{2}[-/]\d{2})\b/);
  const dmyDate = text.match(/\b(\d{2}[-/]\d{2}[-/]20\d{2})\b/);
  if (isoDate) date = isoDate[1];
  else if (dmyDate) date = dmyDate[1];

  // 4. Amount
  let amount = '';
  const amtMatch = text.match(/(?:Rs\.?|INR|₹|Amount\s*[:.-]?)\s*([0-9][0-9,]{1,12}(?:\.[0-9]{1,2})?)/i);
  if (amtMatch) {
    amount = amtMatch[1].replace(/,/g, '');
  }

  // 5. Account Number
  let account_number = '';
  const acctMatch = text.match(/(?:Account\s*(?:No|Number|#)?|A\/C\s*No\.?)\s*[:.-]?\s*([0-9]{8,16})/i);
  if (acctMatch) {
    account_number = acctMatch[1].trim();
  }

  // 6. IFSC Code (4 letters + 0 + 3-6 alphanumerics)
  let ifsc_code = '';
  const ifscLabeled = text.match(/IFSC\s*(?:Code)?\s*[:.-]?\s*([A-Z]{4}[0O][A-Z0-9]{3,6})/i);
  if (ifscLabeled) {
    ifsc_code = ifscLabeled[1].toUpperCase();
  } else {
    const ifscLoose = text.match(/\b([A-Z]{4}0[A-Z0-9]{3,6})\b/);
    if (ifscLoose) ifsc_code = ifscLoose[1].toUpperCase();
  }

  // 7. Account Holder / Payee Name
  let account_holder_name = '';
  const holderMatch =
    text.match(/(?:Account\s*Holder|Issuer|Sign(?:ature)?\s*[:.-]?)\s*[:.-]?\s*([A-Za-z][A-Za-z .]{2,40})/i) ||
    text.match(/Pay\s*to\s*[:.-]?\s*([A-Za-z][A-Za-z .]{2,40})/i);
  if (holderMatch) {
    account_holder_name = cleanLine(holderMatch[1]).replace(/\s+(Date|Amount|Rs|INR).*$/i, '').trim();
  }

  // 8. MICR Info (bottom line containing cheque number, IFSC/account digits, or MICR symbols)
  let micr_info = '';
  const micrLine = lines.find(
    (l) =>
      /[⑆⑇⑈⑉]/.test(l) ||
      (cheque_number && l.includes(cheque_number)) ||
      (account_number && l.includes(account_number) && !/Account\s*No/i.test(l))
  );
  if (micrLine) {
    micr_info = micrLine;
  }

  return {
    account_holder_name,
    cheque_number,
    date,
    amount,
    bank_name,
    account_number,
    ifsc_code,
    micr_info,
  };
}

/**
 * Run browser-side Tesseract OCR on an image File, Blob, or URL.
 */
export async function runBrowserChequeOcr(imageSource, onProgress) {
  const result = await Tesseract.recognize(imageSource, 'eng', {
    logger: (m) => {
      if (onProgress && typeof m.progress === 'number') {
        onProgress({
          status: m.status || 'Recognizing text...',
          progress: Math.round(m.progress * 100),
        });
      }
    },
  });

  const rawText = result?.data?.text || '';
  const confidence = typeof result?.data?.confidence === 'number' ? Math.round(result.data.confidence) : null;
  const extracted = parseChequeText(rawText);

  return {
    extracted,
    rawText,
    confidence,
  };
}

/**
 * Cross-reference extracted/edited cheque fields against the local synthetic customer dataset.
 * Purely a local demonstration consistency check — NOT real cheque authenticity verification.
 */
export async function crossCheckChequeFields(fields) {
  const dataset = await loadDataset();
  const checks = [];

  const acct = String(fields.account_number || '').trim();
  const ifsc = String(fields.ifsc_code || '').trim().toUpperCase();
  const amountNum = parseFloat(String(fields.amount || '').replace(/,/g, ''));

  const matchedCustomer = acct
    ? dataset.customers.find((c) => String(c.account_number) === acct)
    : null;

  if (!acct) {
    checks.push({
      check: 'Account Number Lookup',
      status: 'WARN',
      detail: 'Account number not recognized. Enter or edit manually to cross-check against local synthetic records.',
    });
  } else if (matchedCustomer) {
    checks.push({
      check: 'Account Number Lookup',
      status: 'PASS',
      detail: `Matches synthetic customer ${matchedCustomer.full_name} (${matchedCustomer.customer_uuid}, ${matchedCustomer.bank_name}).`,
    });
  } else {
    checks.push({
      check: 'Account Number Lookup',
      status: 'FAIL',
      detail: `Account number ${acct} was not found in the local synthetic customer dataset.`,
    });
  }

  if (matchedCustomer) {
    if (!ifsc) {
      checks.push({
        check: 'IFSC Code Match',
        status: 'WARN',
        detail: 'IFSC code unrecognized — manual review required.',
      });
    } else if (matchedCustomer.ifsc_code.toUpperCase() === ifsc) {
      checks.push({
        check: 'IFSC Code Match',
        status: 'PASS',
        detail: `IFSC ${ifsc} matches synthetic record for ${matchedCustomer.full_name}.`,
      });
    } else {
      checks.push({
        check: 'IFSC Code Match',
        status: 'FAIL',
        detail: `Extracted IFSC (${ifsc}) differs from customer record (${matchedCustomer.ifsc_code}).`,
      });
    }

    if (Number.isNaN(amountNum) || amountNum <= 0) {
      checks.push({
        check: 'Balance Sufficiency (Demo)',
        status: 'WARN',
        detail: 'Cheque amount unrecognized — enter manually to check against synthetic balance.',
      });
    } else if (amountNum <= matchedCustomer.account_balance) {
      checks.push({
        check: 'Balance Sufficiency (Demo)',
        status: 'PASS',
        detail: `Amount ₹${amountNum.toLocaleString('en-IN')} is within synthetic account balance ₹${matchedCustomer.account_balance.toLocaleString('en-IN')}.`,
      });
    } else {
      checks.push({
        check: 'Balance Sufficiency (Demo)',
        status: 'FAIL',
        detail: `Amount ₹${amountNum.toLocaleString('en-IN')} exceeds synthetic account balance ₹${matchedCustomer.account_balance.toLocaleString('en-IN')}.`,
      });
    }
  }

  if (!fields.date) {
    checks.push({
      check: 'Cheque Date',
      status: 'WARN',
      detail: 'Date not recognized by OCR — verify manually.',
    });
  } else {
    checks.push({
      check: 'Cheque Date',
      status: 'PASS',
      detail: `Extracted date: ${fields.date}`,
    });
  }

  const hasFail = checks.some((c) => c.status === 'FAIL');
  const hasWarn = checks.some((c) => c.status === 'WARN');

  return {
    matchedCustomer,
    checks,
    summaryStatus: hasFail ? 'MISMATCH' : hasWarn ? 'REVIEW_NEEDED' : 'MATCHED',
  };
}
