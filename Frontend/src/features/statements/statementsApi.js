// The Statements API. Every success is {status:true, data|message}; every failure is
// {status:false, code, message}, usually with HTTP 200.
import { ApiError, apiRequest } from "../shared/apiRequest";

const call = async (path, options) => {
  const body = await apiRequest(`statement/${path}`, options);
  if (!body || typeof body !== "object" || body.status !== true) {
    throw new ApiError(body?.message || "Something went wrong. Please try again.", body?.code ?? "500");
  }
  return body.data ?? body;
};

// A PDF can take about a minute to read, so the upload waits up to two and a half minutes.
const UPLOAD_TIMEOUT_MS = 150000;
const PAGE_SIZE = 100;
const MAX_PAGES = 30;

/** Writes to the live backend: reads the file, saves its lines and links matching receipts. */
export const uploadStatement = ({ file, paymentId }) => {
  const form = new FormData();
  form.append("file", file);
  form.append("fk_payment_id", String(paymentId));
  return call("uploadStatement", { method: "POST", form, timeoutMs: UPLOAD_TIMEOUT_MS });
};

/** Statements of one payment method, newest period first. */
export const getStatements = (paymentId, options) =>
  call("getStatements", { query: { fk_payment_id: paymentId }, ...options });

export const getTransactionsPage = ({ paymentId, year, status, page = 1 }, options) =>
  call("getTransactions", {
    query: { fk_payment_id: paymentId, year, status, page, page_size: PAGE_SIZE },
    ...options,
  });

/** Every line of a payment method (all years), loading page after page. */
export const getAllTransactions = async (paymentId, options) => {
  const rows = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await getTransactionsPage({ paymentId, page }, options);
    rows.push(...(result.rows || []));
    if (!result.has_more) return { rows, truncated: false };
  }
  return { rows, truncated: true };
};

/** Writes to the live backend: links a receipt to a line (the line becomes Matched). */
export const linkTransaction = (transactionId, receiptId) =>
  call("updateTransaction", {
    method: "PUT",
    json: { transaction_id: Number(transactionId), action: 0, fk_receipt_id: Number(receiptId) },
  });

/** Writes to the live backend: removes the link (the line goes back to "+ Add Receipt"). */
export const unlinkTransaction = (transactionId) =>
  call("updateTransaction", {
    method: "PUT",
    json: { transaction_id: Number(transactionId), action: 1 },
  });

/** Writes to the live backend: deletes a statement and its lines; linked receipts are unlinked. */
export const deleteStatement = (statementId) =>
  call("deleteStatement", { method: "DELETE", query: { id: statementId } });
