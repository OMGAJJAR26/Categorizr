// Creates a receipt for a statement line that has none. The receipt is saved and linked to
// the line in one step by sending `transaction_id` to addReceiptv1.
import { ApiError, apiRequest } from "../shared/apiRequest.js";
import { parseDateInputToUnix, productDateToApiReceiptDate } from "../../utils/receiptDate.js";

/** The addReceiptv1 body: the same fields the Add Receipt screen sends, plus transaction_id. */
export const buildReceiptPayload = ({ line, account, merchant, category, userId, mediaUrl = "" }) => {
  const productDate = parseDateInputToUnix(line.date);
  const total = Math.abs(line.amount).toFixed(2);
  return {
    id: 0,
    fk_user_id: userId,
    storeName: merchant.trim(),
    product_name: "",
    // The photo is already uploaded (uploadmediaV1); the Add Receipt screen stores its URL in both fields.
    emailAttachment: mediaUrl || "0",
    purchasePrice: total,
    total_amount: total,
    payment_category_type: 0,
    status: 0,
    paymentType: account.card.type,
    last_4_digit_card: account.card.last4,
    card_issuer_name: account.card.issuer,
    fk_original_receipt_id: "0",
    fk_forward_from_receipt_id: "0",
    receipt_category: 0,
    product_date: productDate,
    receipt_date: productDateToApiReceiptDate(productDate),
    expense_type: category,
    receipt_image: mediaUrl || "0",
    store_image: "",
    notes: "",
    receipt_forwarded: "0",
    receipt_tag: "0,0,0,0,0,0,0",
    is_draft: 0,
    is_verify: 0,
    receipt_tax_values: [],
    transaction_id: Number(line.id),
  };
};

/** Writes to the live backend: creates a receipt and links it to the statement line. */
export const createReceiptForLine = async (details) => {
  const userId = parseInt(localStorage.getItem("fk_user_id"), 10) || 0;
  const body = await apiRequest("receipt/addReceiptv1", {
    method: "POST",
    json: buildReceiptPayload({ ...details, userId }),
  });
  // A rejected link comes back as {code, message} with HTTP 200, and no receipt is created.
  if (!body || typeof body !== "object" || (body.code && !body.id)) {
    throw new ApiError(body?.message || "The receipt could not be saved.", body?.code ?? "500");
  }
  return body;
};
