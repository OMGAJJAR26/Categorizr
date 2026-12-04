// Receipts that are matched to a bank / card statement line. The server holds the truth
// (GET /api/statements/matched-receipts); a copy is kept on this device, per user, so the
// "Matched" label is right as soon as the list loads. Unlike Gmail imports, a match can be
// undone, so saving REPLACES the stored list.

const key = () => `cat_stmt_matched_${localStorage.getItem("fk_user_id") || "anon"}`;

export const loadStatementMatchedIds = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key()) || "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

export const saveStatementMatchedIds = (ids = []) => {
  const clean = Array.from(new Set(ids.map(String))).filter((id) => id && id !== "0");
  try {
    localStorage.setItem(key(), JSON.stringify(clean));
  } catch {
    /* storage unavailable: the label then waits for the server answer */
  }
  return clean;
};

// Suggestions the user turned down ("lineId:receiptId"), so they are not offered again.
const rejectedKey = () => `cat_stmt_rejected_${localStorage.getItem("fk_user_id") || "anon"}`;

export const loadRejectedMatches = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(rejectedKey()) || "[]");
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
};

export const addRejectedMatch = (lineId, receiptId) => {
  const set = loadRejectedMatches();
  set.add(`${lineId}:${receiptId}`);
  try {
    localStorage.setItem(rejectedKey(), JSON.stringify(Array.from(set).slice(-2000)));
  } catch {
    /* storage unavailable */
  }
  return set;
};
