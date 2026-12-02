# Feedback API: notes for the backend

`categorizerswagger.yaml` in this folder is the live Categorizr swagger file
(`https://categorizr.com/emailserver/categorizerswagger.yaml`) **plus the two feedback end points
and three definitions**. Nothing else in it was changed. The fluxswagger page reads that URL, so
the new file has to replace the one on categorizr.com for the end points to show up there.
If the live file has changed since, add `feedback-paths.yaml` (under `paths:`) and
`feedback-definitions.yaml` (under `definitions:`) instead of replacing it.

| End point | What it does |
| --- | --- |
| `POST /userfeedback/addFeedback` | Saves one rating (1 to 5), the word for it (Bad, Poor, Okay, Good, Excellent) and an optional message of up to 500 characters. The user comes from the `Accesstoken` header. |
| `GET /userfeedback/getFeedbackStatus` | `{ "submitted": true/false, "rating", "submittedAt" }`, so the app does not ask again on another device. |

Create the table with `tbl_user_feedback.sql`.

## How the web app behaves (so the backend knows what to expect)
- The popup opens once per user, right after a receipt is added that makes three or more saved receipts.
- Before opening it, the app calls `getFeedbackStatus`. If that answers `submitted: true`, it does not
  open. If the call fails or the end point does not exist yet, the app falls back to remembering the
  answer in the browser.
- If `addFeedback` cannot be reached, or answers with an error body (`{ code, message }` where code is
  not "0"), the answer is kept in the browser and sent again the next time the home page opens, so the
  same answer can arrive more than once if the first reply was lost. Use `submittedAt` to ignore a repeat
  from the same user if that matters.
- Errors use HTTP 200 and the usual `Error` body, for example code 010 "Session Token Invalid".

## QuickBooks flag on receipts (for the mobile badge)
`categorizerswagger.yaml` also adds a read-only `quickbooks_linked` ("0" / "1") property to the
`UserReceipt` and `UserReceiptv1` definitions. Return it from every end point that returns receipts. It is
`1` when `tbl_quickbooks_linked_receipt` has a row for that `fk_user_id` and `fk_receipt_id`.
If the live swagger has changed, add `quickbooks-linked-property.yaml` to those two definitions instead.
