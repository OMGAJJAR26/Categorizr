# Gmail read-only access for eReceipts: findings and plan

Goal: when a user is in the web app, ask them to give Categorizr **read-only** access to their Gmail,
so receipts in their inbox are found and added to the web app automatically.

## What is built (all in this repo)

**Web app (`Frontend/`)**
- **Integrations window → Email Receipts → Gmail.** "Connect Gmail" shows a short explanation first
  (read-only, only receipts are kept, disconnect any time, Privacy Policy link), then goes to Google.
  When connected it shows the address, "last checked", **Check for new receipts now** and Disconnect.
- **Home page prompt.** A dismissible banner, shown only when the server answers and the user is not connected.
- **Auto-import** (`hooks/useGmailAutoImport.js`): once connected, the home page asks the server for new
  receipt emails when it opens, every 10 minutes while open, when the tab is shown again, and on
  "Check now". Each one becomes a **draft receipt** with the date, merchant (Miscellaneous if unknown)
  and total, and lands in **Needs Review**. A toast says how many arrived.
- **Badge.** Receipts added this way show **"Needs Review - Auto-Imported"**. eReceipts that arrive by
  email (username@categorizr.com) and receipts from the multiple-receipt upload keep plain **"Needs Review"**.
- **No duplicates**, three layers: the server never hands out the same Gmail message twice; it also
  skips the same shop + day + amount arriving in two emails; and the web app skips anything that
  already matches a receipt in the user's list.

**Node service (`server/`)** - routes under `/api/integrations/gmail`, tests in `server/test/`
(`npm test`). Every call except Google's callback needs the user's own session token (`Accesstoken`
header); the service asks the Categorizr backend whose token it is, so one user can never reach
another's mailbox. The user id in a URL is never trusted.

| Call | Purpose |
| --- | --- |
| `POST /connect-url` `{return_url}` | returns Google's consent link (state is signed and expires in 10 minutes) |
| `GET /callback` | Google redirects here; stores the encrypted refresh token; sends the browser back to `?gmail=connected` or `?gmail=error&reason=` |
| `GET /status` | `{success, connected, email, lastScanAt}`; `503 not_configured` until the Google keys are set (the app then says "Coming soon") |
| `DELETE /disconnect` | revokes the token at Google and deletes the connection |
| `POST /scan` `{force?}` | finds new receipt emails, reserves each, returns `{items:[{claimId, merchant, total, date}]}` (at most one scan per 5 minutes unless forced) |
| `POST /confirm` `{claimId, receiptId}` | the web app created the receipt (`receiptId` `"0"` = it was already there) |
| `POST /release` `{claimId}` | the web app could not create it; it is offered again next time |
| `GET /imported-receipts` | ids of receipts created from Gmail (drives the badge) |

**How an email becomes a receipt** (`services/gmailParser.js`, no AI, so no email text leaves our servers):
Gmail search for receipt-like mail (not Promotions) from the last 30 days on the first scan, then only
new mail; the **total** is the labelled "Grand total / Amount paid / Total" (an email with no total is
skipped); the **date** is the "Order date / Date" in the text, else the email's own date; the
**merchant** is the sender's name cleaned up (PayPal/Square/Stripe receipts use the name in the subject),
else the domain, else "Miscellaneous". US dollars only for now; other currencies are skipped.
Limits of this first version: receipts that exist only as a PDF/image attachment are not read, and
some unusual layouts will be missed or show the wrong total; the user checks every receipt under
Needs Review before saving. Better reading (attachments, an AI pass) can be added later.

**Tables** (`server/sql/tbl_gmail.sql`, also created on first use): `tbl_gmail_connection` (refresh token
AES-256-GCM encrypted) and `tbl_gmail_imported_message` (one row per Gmail message ever looked at:
state, fingerprint, the Categorizr receipt id). No email text is stored.

## To switch it on (needs the Google account owner)
1. Google Cloud project: enable the **Gmail API**; OAuth consent screen with scope `gmail.readonly`;
   create an OAuth client of type *Web application* with the redirect URI
   `https://<node-host>/api/integrations/gmail/callback`. While unverified, add the testers' Gmail
   addresses as Test users (max 100).
2. Set on the Node host: `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REDIRECT_URI`,
   `GMAIL_TOKEN_KEY` (long random string; losing it disconnects everyone), plus the existing `DB_*`
   variables. Optional: `PHP_API_BASE`, `GMAIL_SCAN_DAYS`, `GMAIL_MAX_PER_SCAN` (see `server/env.example`).
3. Public launch needs Google's verification and the CASA security review (next section).

## Known limit of this design
Receipts are created **by the web app**, using the user's own session, because that is the only
place the Categorizr session token exists. So new Gmail receipts are picked up when the user opens the
web app (or the mobile app, once it does the same). A background import that works while nobody has
the app open would need the Categorizr backend to create receipts for a user from the Node service
(a server-side key or endpoint); decide that with the backend developer if wanted.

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
