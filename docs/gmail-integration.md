# Gmail read-only access for eReceipts: findings and plan

Goal: when a user is in the web app, ask them to give Categorizr **read-only** access to their Gmail,
so receipts in their inbox are found and added to the web app automatically.

## What is built (all in the web app)

The web app reads Gmail **directly from the browser**, so no backend work is needed.

- **Sign-in:** Google Identity Services opens Google's own window where the user allows read-only access.
  The page gets a short-lived access token (about an hour), kept in memory only. There is no client secret,
  no refresh token and no server in the middle. Code: `Frontend/src/api/gmailClient.js`.
- **Integrations window → Email Receipts → Gmail.** "Connect Gmail" explains first (read-only, only receipts
  are kept, disconnect any time, Privacy Policy link), then opens Google's window. When connected it shows
  the address, "last checked", **Check for new receipts now** and Disconnect (which asks Google to end the access).
- **Home page prompt.** A dismissible invitation to connect; after connecting it checks right away.
- **Auto-import** (`hooks/useGmailAutoImport.js`): the home page checks Gmail when it opens, every 2 minutes
  while open, when the tab is shown again, and on "Check now". Each receipt email becomes a **draft receipt**
  with the date, merchant (Miscellaneous if unknown) and total, in **Needs Review**. When Google needs a tap to
  renew access, a **Check Gmail** button appears.
- **Badge.** Imported receipts show **"Needs Review - Auto-Imported"**. The receipt's note starts with
  `Imported from Gmail`, which is saved with the receipt, so it shows on every device and mobile can read it.
  eReceipts by email (username@categorizr.com) and multi-receipt uploads keep plain **"Needs Review"**.
- **Fits what the user already has** (`addGmailDraft` in `DataContext.jsx`, rules in `utils/gmailResolve.js`):
  - **Merchant:** the user's own record is used (their spelling and logo). A new shop is added with a logo
    (the starter-list logo, else the shop's website icon) and joins the merchant list.
  - **Payment method:** the saved card with the same brand and last four digits (read from lines such as
    "Visa ending in 4242"); a new card is added with its brand logo.
  - **Expense category:** the category the user already uses for that shop; else an existing category that
    fits a first guess (Travel, Restaurants, Software ...); else the guess is added as a new category.
  - **Tax types:** matched by name (Sales Tax, GST, HST ...); a new tax type is added with its rate, and each
    tax line on the receipt points at it.
  - **Attachment:** a receipt PDF or picture attached to the email (logos and signatures are skipped; a PDF
    is preferred, 8 KB to 10 MB) is uploaded and attached to the receipt automatically.
- **No duplicates:** the emails already read are remembered on the device, and a receipt whose shop, day and
  amount match one already in the account (kept on the server) is never added again.

**How an email becomes a receipt** (`utils/gmailParser.js`, no AI, so no email text leaves the browser):
Gmail search for receipt-like mail (not Promotions) from the last 30 days on the first check, then only newer
mail; the **total** is the labelled "Grand total / Amount paid / Total" (an email with no total is skipped);
the **date** is the "Order date / Date" in the text, else the email's own date; the **merchant** is the
sender's name cleaned up (PayPal/Square/Stripe receipts use the name in the subject), else the domain, else
"Miscellaneous". US dollars only; other currencies are skipped. Receipts that exist only as a PDF/image
attachment are not read, and some unusual layouts will be missed or show the wrong total; the user checks
every receipt under Needs Review before saving.

## To switch it on (the Google account owner, about 15 minutes)
1. Google Cloud Console: enable the **Gmail API**; OAuth consent screen with scope `gmail.readonly`
   (while unverified, add testers' Gmail addresses as Test users, maximum 100).
2. Credentials → OAuth client ID → **Web application**. Under **Authorized JavaScript origins** add every
   address the app runs on (for example `https://categorizr-staging.vercel.app`, `https://app.categorizr.com`,
   `http://localhost:5173`). No redirect URI is needed.
3. Set `VITE_GOOGLE_CLIENT_ID` (the Client ID, ending `.apps.googleusercontent.com`; it is public) in the
   Vercel project and redeploy. Until then Gmail says "Coming soon".
4. Public launch needs Google's verification and the CASA security review (next section).

## Limits of this design
The check only runs while the web app is open, and Google may ask for a tap about once an hour to renew access
(the "Check Gmail" button). A background import that works while nobody has the app open needs a server-side
Gmail connection with Google's refresh token. The Node code for that (`server/` Gmail routes) is kept but
**not used** by the web app; it can be removed or revived later.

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
