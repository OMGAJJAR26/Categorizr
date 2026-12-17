// Reads the user's receipts from a date onward (getreceiptfromdatev1). Used to find the receipts
// that could belong to a "Needs Review" statement line. Read only.
import { ApiError, SESSION_MESSAGE, apiRequest } from "../shared/apiRequest.js";

/** Raw receipts dated on or after `fromUnix` (unix seconds). An empty account gives []. */
export const getReceiptsFrom = async (fromUnix, options) => {
  const userId = localStorage.getItem("fk_user_id");
  if (!userId) throw new ApiError(SESSION_MESSAGE, "010");
  const body = await apiRequest("user/getreceiptfromdatev1", {
    query: { fk_user_id: userId, date_time_stamp: fromUnix },
    ...options,
  });
  if (Array.isArray(body)) return body;
  // {"code":"001","message":"No Records Found"} just means there are none.
  if (body && typeof body === "object" && String(body.code) === "001") return [];
  throw new ApiError(body?.message || "Couldn't load your receipts. Please try again.", body?.code ?? "500");
};
