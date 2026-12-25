// Pure helpers that turn API data into what the Statements screens show. No React and no
// network here, so they are easy to test.
import {
  getApiPaymentMethodDisplayName,
  getBrandFromPaymentApiRecord,
  getLast4FromPaymentApiRecord,
  normalizeLast4,
} from "../../utils/paymentMethodUtils.js";
import { resolveReceiptCalendarUnix } from "../../utils/receiptDate.js";

// Transaction status from the API -> the status name our pills use.
const STATUS_BY_CODE = { 0: "missing", 1: "matched", 2: "review", 3: "no_receipt" };

const BRAND_LOOK = {
  Visa: { short: "VISA", color: "#1a1f71" },
  MasterCard: { short: "MC", color: "#eb5f1a" },
  "American Express": { short: "AMEX", color: "#2e77bc" },
  Discover: { short: "DISC", color: "#e55c20" },
  "Diners Club": { short: "DINERS", color: "#0079be" },
  "Debit Card": { short: "DEBIT", color: "#7d7d7d" },
};

/** One payment method (getPaymentMethodv1 record) as a card on the Statements Hub. */
export const accountFromPayment = (record) => {
  const brand = getBrandFromPaymentApiRecord(record) || "";
  const look = BRAND_LOOK[brand] || {
    short: brand ? brand.slice(0, 5).toUpperCase() : "CARD",
    color: "#64748B",
  };
  const needsReview = Number(record.needs_review_count) || 0;
  return {
    id: String(record.id),
    paymentId: Number(record.id),
    name: getApiPaymentMethodDisplayName(record) || "Payment method",
    // The name shown to the user; statementAccounts numbers it when another account has the same name.
    title: getApiPaymentMethodDisplayName(record) || "Payment method",
    brand: look.short,
    color: look.color,
    hasCardNumber: Boolean(getLast4FromPaymentApiRecord(record)),
    // How a receipt paid with this method is saved (same fields the Add Receipt screen sends).
    card: {
      type: brand,
      last4: getLast4FromPaymentApiRecord(record),
      issuer: (record.card_issuer_name || "").toString().trim(),
    },
    lastStatement: record.last_statement_date || null,
    needsReview,
  };
};

/**
 * Only real payment methods with an id can own statements; cash can't be on a statement.
 * Accounts with the very same name (no card number to tell them apart) are numbered by id,
 * lowest id first: "Bank of America", "Bank of America (2)", "Bank of America (3)". Going by id
 * keeps the numbers the same on every page load.
 */
export const statementAccounts = (apiPaymentMethods) => {
  const accounts = (apiPaymentMethods || [])
    .filter((m) => m && Number(m.id) > 0)
    .filter((m) => getBrandFromPaymentApiRecord(m) !== "Cash")
    .map(accountFromPayment);
  const byName = new Map();
  accounts.forEach((a) => byName.set(a.name, [...(byName.get(a.name) || []), a]));
  const numbered = new Map();
  byName.forEach((group) => {
    if (group.length < 2) return;
    [...group]
      .sort((a, b) => a.paymentId - b.paymentId)
      .forEach((a, index) => index > 0 && numbered.set(a.id, `${a.name} (${index + 1})`));
  });
  return accounts.map((a) => (numbered.has(a.id) ? { ...a, title: numbered.get(a.id) } : a));
};

const toIsoDate = (unix) => {
  const ts = resolveReceiptCalendarUnix(unix);
  return ts > 1000000 ? new Date(ts * 1000).toISOString().slice(0, 10) : "";
};

// The app's receipts carry `paymentDisplay` as {title, subtitle, logoUrl}; "-" means none.
const paymentTitle = (display) => {
  const title = typeof display === "string" ? display : display?.title;
  return typeof title === "string" && title.trim() && title.trim() !== "-" ? title.trim() : "";
};

const receiptAmount = (receipt) => Number(receipt.purchasePrice ?? receipt.purchase_price) || 0;

// Card type with any "*1234" removed, lower case: "MasterCard *7836" -> "mastercard".
const cardTypeOf = (receipt) =>
  String(receipt.paymentBrand ?? receipt.payment_method_name ?? receipt.paymentType ?? "")
    .replace(/\s*\*\s*\d+/g, " ")
    .trim()
    .toLowerCase();

// Last 4 digits of the card a receipt was paid with, from its own field or from "Visa *3777".
const cardLast4Of = (receipt) => {
  const own = normalizeLast4(receipt.card_last4 || receipt.last_4_digit_card || receipt.last4DigitCard);
  if (own) return own;
  const match = String(receipt.paymentType ?? "").match(/\*\s*(\d{3,4})\s*$/);
  return match ? normalizeLast4(match[1]) : "";
};

const rawPaymentLabel = (receipt) => {
  const type = String(receipt.paymentType ?? "").replace(/\s*\*\s*\d+/g, " ").trim();
  const last4 = cardLast4Of(receipt);
  return type || last4 ? `${type}${last4 ? ` *${last4}` : ""}`.trim() : "";
};

const firstImageUrl = (...values) =>
  values.map((v) => String(v ?? "").split(",")[0].trim()).find((v) => /^https?:\/\//i.test(v)) || "";

/** The receipt fields the Review Match panel needs, from a receipt in the app's list. */
export const receiptSummary = (receipt) =>
  receipt
    ? {
        id: String(receipt.id),
        merchant: receipt.storeName || receipt.merchant || "",
        category: receipt.expense_type || "",
        date: toIsoDate(receipt.product_date),
        total: receiptAmount(receipt),
        paymentMethod: paymentTitle(receipt.paymentDisplay) || rawPaymentLabel(receipt),
        image: firstImageUrl(receipt.receipt_image, receipt.emailAttachment),
      }
    : null;

/** A getTransactions row as a ledger line. `receiptsById` is a Map of the user's receipts. */
export const lineFromRow = (row, receiptsById) => {
  const receiptId = Number(row.fk_receipt_id) || 0;
  const receipt = receiptId ? receiptSummary(receiptsById.get(String(receiptId))) : null;
  return {
    id: String(row.id),
    statementId: Number(row.fk_statement_id) || 0,
    date: row.date,
    description: row.description || "",
    merchant: receipt?.merchant || row.description || "Transaction",
    category: receipt?.category || "",
    amount: Number(row.amount) || 0,
    code: Number(row.status),
    status: STATUS_BY_CODE[Number(row.status)] || "missing",
    receiptId,
    receipt,
  };
};

const daysBetween = (a, b) => Math.round(Math.abs(Date.parse(a) - Date.parse(b)) / 86400000);

/** "same amount, 1 day apart" for one receipt choice in the Review Match panel. */
export const matchReason = (line, receipt) => {
  if (!receipt) return "";
  const amount = Math.abs(line.amount - receipt.total) < 0.005 ? "same amount" : "amounts differ";
  const days = receipt.date ? daysBetween(line.date, receipt.date) : null;
  const when = days === null ? "" : days === 0 ? ", same day" : `, ${days} day${days === 1 ? "" : "s"} apart`;
  return `${amount}${when}`;
};

// A receipt can belong to a line when its date is at most this many days from the line's date.
export const MATCH_DAYS = 3;

/**
 * Where to start when asking for receipts: the line's date minus the match window, plus one
 * extra day so a time-zone difference can't hide a receipt. The server only takes a start date,
 * so the end of the window is checked in findReceiptChoices.
 */
export const receiptWindowStart = (lineDate) =>
  Math.floor(Date.parse(`${lineDate}T00:00:00Z`) / 1000) - (MATCH_DAYS + 1) * 86400;

/**
 * Receipts that could belong to a "Needs Review" line (the server only says that more than one
 * fits, so we look for them): the same card type and last 4 digits as the account, the same
 * amount, a date within 3 days of the line, and not yet linked to another line. `receipts` are
 * getreceiptfromdatev1 records, raw or as the app keeps them. Closest date first.
 *
 * The date compared is the receipt's own date (`product_date`, the date on the receipt). When the
 * receipt was added to the app plays no part, so a receipt added weeks after the purchase still
 * matches. `excludeIds` are receipts already linked here that the list may not know about yet.
 */
export const findReceiptChoices = ({ line, account, receipts, excludeIds }) => {
  const last4 = account?.card?.last4;
  if (!last4) return []; // without a card number nothing can be matched safely
  const type = String(account.card.type ?? "").trim().toLowerCase();
  return (receipts || [])
    .filter((r) => cardLast4Of(r) === last4)
    .filter((r) => !type || cardTypeOf(r) === type)
    .filter((r) => Math.abs(receiptAmount(r) - Math.abs(line.amount)) < 0.005)
    .filter((r) => (Number(r.fk_transaction_id) || 0) === 0)
    .filter((r) => !excludeIds?.has(String(r.id)))
    .map((r) => receiptSummary(r))
    .filter((choice) => choice.date && daysBetween(line.date, choice.date) <= MATCH_DAYS)
    .sort((a, b) => daysBetween(line.date, a.date) - daysBetween(line.date, b.date) || Number(a.id) - Number(b.id))
    .map((choice) => ({ ...choice, reason: matchReason(line, choice) }));
};

/** Lines that still need the user: nothing linked (0) or waiting for review (2). */
export const countToReview = (lines) =>
  lines.filter((l) => l.status === "missing" || l.status === "review").length;

export const countByStatus = (lines, status) => lines.filter((l) => l.status === status).length;

/** What to tell the user after an upload. */
export const describeUpload = (result) => {
  if (Number(result?.import_status) === 3) {
    return { type: "info", message: "This statement was already uploaded. Nothing new was added." };
  }
  const count = Number(result?.transaction_count) || 0;
  const lines = `${count} transaction${count === 1 ? "" : "s"}`;
  return Number(result?.balance_ok) === 1
    ? { type: "success", message: `Statement uploaded: ${lines} found.` }
    : {
        type: "warning",
        message: `Statement uploaded: ${lines} found. The totals couldn't be verified, so please check the transactions.`,
      };
};
