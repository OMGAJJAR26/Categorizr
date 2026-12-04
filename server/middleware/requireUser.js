// middleware/requireUser.js
// Sets req.uid from the caller's own session token ("Accesstoken" header), by asking the
// Categorizr backend whose token it is. A user id sent in a URL or body is never trusted.
import { userIdForToken } from "../services/gmailService.js";

export async function requireUser(req, res, next) {
  const uid = await userIdForToken(req.headers.accesstoken);
  if (!uid) return res.status(401).json({ success: false, error: "unauthorized" });
  req.uid = uid;
  next();
}
