# Bank and credit card statements: upload, ledger and matching

## What the user gets (web app)
- **Statements** (bank icon in the header, `/statements`): the Reconciliation Center lists every uploaded
  statement with its status (Needs Review, Missing Receipts, Reconciled) and an **Upload Statement** button.
- **Upload:** choose Credit card or Bank account, the account (matches a payment method, or type a name)
  and a **CSV** exported from the bank. For a card the user can say whether purchases are negative or
  positive numbers (detected automatically by default). The file is read in the browser; only the parsed
  lines are sent to the server. Columns are found by their header names; Category, Transaction ID and
  Balance columns are shown only when the statement has them.
- **Ledger** (`/statements/:id`): date, merchant/description, category, transaction ID, amount (card) or
  withdrawal / deposit (bank), balance, and a **Receipt** column:
  - **Matched** (check): linked to a receipt; tap to open it.
  - **Needs Review**: a receipt with the same amount was found but the name does not clearly fit (or two fit);
    tap to see both side by side and **Confirm match**, **Not this receipt** or open the receipt.
  - **Add Receipt**: no receipt found; opens Add Receipt filled with the date, merchant and total. Saving it
    matches it to the line automatically.
  - **No Receipt**: excludes the line (bank fees, transfers, ATM...); Undo is available.
  - **Deposit** (money in): choose Income, Refund or Credit; these never ask for a receipt.
  - Filters: All, Needs Review, Missing Receipt, Matched, Deposits, No Receipt.
- **Main Receipts screen:** a green **Matched** label appears to the right of the cloud icon on every receipt
  matched to a statement line.

## Matching rules (`Frontend/src/utils/statementMatching.js`)
A line matches a receipt only when the **total is identical** and the receipt date is within 4 days (card)
or 3 days (bank). It is an automatic **Matched** when the shop name also fits (the statement text
"THE HOME DEPOT #4512 OAKVILLE ON" fits "Home Depot") and the date is within 3 days and no other receipt fits
equally well; otherwise **Needs Review**. A receipt is matched to one line only. Decisions the user made are
never changed. A line whose receipt was deleted becomes open again. Uploading an overlapping statement does
not add a line twice (each line has a fingerprint).

## Backend (Node service, built)
Routes under `/api/statements`, all need the user's own `Accesstoken` (same check as the Gmail routes):
`GET /` list with counts, `POST /` upload parsed lines, `GET /:id`, `PATCH /lines`, `DELETE /:id`,
`GET /matched-receipts`. Tables: `server/sql/tbl_statement.sql` (also created on first use). No new
environment variables: it uses the existing `DB_*` and `PHP_API_BASE`. Tests: `server/test/statementValidate.test.js`.
Money is stored in cents; dates are UNIX seconds at 12:00 UTC.

## For mobile / later
- Mobile needs `statement_matched` ("1"/"0") on every receipt, like `quickbooks_linked`: "1" when
  `tbl_statement_line` has a row with `state = 'matched'` for that `fk_user_id` + `fk_receipt_id`.
- PDF statements are not read yet (CSV only). The next step is PDF text extraction on the server.
- Matching runs in the web app (it has the receipts); the server stores the result so every device sees it.
