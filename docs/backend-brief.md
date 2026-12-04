# Backend to-do (short)

1. **Feedback API** (details in `docs/api/`): create `tbl_user_feedback`, build
   `POST /userfeedback/addFeedback` and `GET /userfeedback/getFeedbackStatus`, replace the swagger
   file with `docs/api/categorizerswagger.yaml`.
2. **QuickBooks badge on mobile:** return `quickbooks_linked` ("1"/"0") on every receipt the apps get
   (`getreceiptfromdatev1`, `getreceiptfromdate`, `getuserreceipt`, `getreceipthistory`,
   `getunreaduserreceipt`). It is `1` when `tbl_quickbooks_linked_receipt` has a row for that
   `fk_user_id` + `fk_receipt_id`; no new table. Already in the swagger copy. The web app reads it too.
3. **Gmail (read-only) for eReceipts:** the Node service part is built (`server/`, see
   `docs/gmail-integration.md`): connect, scan, tables, routes, tests. To switch it on: create the Google
   OAuth client, set the `GMAIL_*` variables, run/allow the two tables. **For the mobile apps** to show
   the "Needs Review - Auto-Imported" badge and sync these receipts, add `gmail_imported` ("1"/"0") to
   every receipt like `quickbooks_linked`: "1" when `tbl_gmail_imported_message` has a row with
   `state = 'imported'` for that `fk_user_id` + `fk_receipt_id`. Receipts themselves already sync,
   because the web app creates them through `addReceiptv1` as drafts (`is_draft = 1`).

4. **New payment types:** the web app now offers Checking Account, Savings Account and Line of Credit
   when adding a payment method, and sends `card_type` **9, 10 and 11** for them (0 to 8 are unchanged).
   Make sure `addPaymentMethodv1` / `updatePaymentMethodv1` accept and store 9 to 11, and that
   `getPaymentMethodv1` returns them. **Confirm these numbers match what the mobile apps already use.**

5. **Statements (bank / credit card matching):** built in the Node service (`/api/statements`, see
   `docs/statements.md`). To switch it on: deploy the Node service (tables are created on first use, SQL in
   `server/sql/tbl_statement.sql`). **For mobile:** return `statement_matched` ("1"/"0") on every receipt: "1"
   when `tbl_statement_line` has a row with `state = 'matched'` for that `fk_user_id` + `fk_receipt_id`.

# Mobile apps (iOS and Android)
Show a green **Matched** label to the right of the cloud icon on a receipt with `statement_matched = "1"`.
Show **"Needs Review - Auto-Imported"** instead of "Needs Review" on a draft receipt whose
`gmail_imported = "1"` (once the backend returns it). eReceipts by email and multi-receipt uploads keep "Needs Review".
Show the QuickBooks badge (`docs/mobile/quickbooks-badge.png`) on any receipt with
`quickbooks_linked = "1"`, always to the right of the "Received" and "Forwarded" badges when those show.
