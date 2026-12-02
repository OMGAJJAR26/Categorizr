# Gmail read-only access for eReceipts: findings and plan

Goal: when a user is in the web app, ask them to give Categorizr **read-only** access to their Gmail,
so receipts in their inbox are found and added to the web app automatically.

## What is built in the web app (frontend)
- **Integrations window → "Email Receipts" → Gmail.** "Connect Gmail" shows a short explanation first
  (read-only, only receipts are kept, disconnect any time, link to the Privacy Policy), then
  "Continue to Google". When connected it shows the Gmail address and a Disconnect button.
- **Home page prompt.** A dismissible banner ("Get your eReceipts automatically"), shown only when the
  backend answers the status call and the user is not connected. If dismissed it returns after 30 days.
- **Coming back from Google.** The app reads `?gmail=connected` or `?gmail=error&reason=access_denied|missing_user|config`.
- Until the backend answers `status`, the card says "Coming soon" and the banner stays hidden, so users
  never see a button that leads nowhere.

The frontend expects these three end points on the Node service (next to QuickBooks and Xero):

| Call | Returns |
| --- | --- |
| `GET /api/integrations/gmail/connect?fk_user_id=&return_url=` | redirects to Google's consent screen; afterwards redirects to `return_url/homepage?gmail=connected` (or `?gmail=error&reason=...`) |
| `GET /api/integrations/gmail/status?fk_user_id=` | `{ "success": true, "connected": true, "email": "name@gmail.com", "lastScanAt": 1796000000 }` (`lastScanAt` in UNIX seconds) |
| `DELETE /api/integrations/gmail/disconnect?fk_user_id=` | `{ "success": true }`; revokes the token at Google and stops scanning |

## What Google requires (plan for this: it decides the timeline)
- The scope is `https://www.googleapis.com/auth/gmail.readonly`. Google treats it as a **restricted
  scope**. It cannot be limited to "receipts only"; read-only is the narrowest scope that lets an app
  read message bodies and attachments (`gmail.metadata` only gives headers, which is not enough).
- Before it can be offered to the public, the app needs Google's **OAuth verification**: a verified
  domain, a privacy policy that says how Gmail data is used, the Limited Use disclosure, and a short
  demo video of the consent flow.
- Because the data is processed on a server, Google also requires an **annual third-party security
  assessment (CASA)** for restricted scopes. It is paid for by the app owner. Check Google's current
  process and pricing before committing; plan for weeks to a few months.
- Until verified, the app can only be used by up to 100 listed test users, they see an "unverified
  app" warning, and in testing mode the refresh token expires after 7 days.
- Google's API Services User Data Policy (Limited Use) applies: use the data only for this feature,
  no advertising, no human reading of the emails except with consent, for security or the law.

## A faster option that needs no Google review
Users can already send eReceipts to Categorizr by email (the existing eReceipt feature). A short
in-app guide could show how to create a **Gmail filter that forwards receipt emails** to their
Categorizr eReceipt address. That works today and can run while the Google review is in progress.

## Suggested backend design (Node service)
- **OAuth:** authorization-code flow with `access_type=offline` and `prompt=consent`; ask only for
  `gmail.readonly` plus `openid email` (to show the address). `state` carries the user id and a nonce.
  Keep only the refresh token, encrypted at rest.
- **Tables** (same MySQL database as `tbl_user`):
  `tbl_gmail_connection` (fk_user_id, email, refresh_token encrypted, history_id, last_scan_at, status, created_at)
  and `tbl_gmail_imported_message` (fk_user_id, gmail_message_id unique, fk_receipt_id, created_at) so a
  message is never imported twice.
- **Scanning:** a first pass over a limited window (for example the last 90 days, and tell the user),
  then incremental checks with Gmail `history.list` and the stored history id, every few hours. Push
  notifications (a Pub/Sub watch) can come later; they need a topic and a renewal every 7 days.
- **Finding receipts:** a Gmail search such as `(subject:(receipt OR order OR invoice)) newer_than:90d`,
  then run each match through the existing eReceipt parsing, and create the result as a **draft**
  (`is_draft = 1`, linked to the email) so it lands in "Receipts to Review" for the user to confirm.
- **Privacy:** do not keep email bodies after parsing; on disconnect, revoke the token
  (`https://oauth2.googleapis.com/revoke`) and stop scanning. What the app tells users ("only receipts
  are kept") must be true of the backend.
