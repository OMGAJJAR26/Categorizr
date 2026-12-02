# Backend to-do (short)

1. **Feedback API** (details in `docs/api/`): create `tbl_user_feedback`, build
   `POST /userfeedback/addFeedback` and `GET /userfeedback/getFeedbackStatus`, replace the swagger
   file with `docs/api/categorizerswagger.yaml`.
2. **QuickBooks badge on mobile:** return `quickbooks_linked` ("1"/"0") on every receipt the apps get
   (`getreceiptfromdatev1`, `getreceiptfromdate`, `getuserreceipt`, `getreceipthistory`,
   `getunreaduserreceipt`). It is `1` when `tbl_quickbooks_linked_receipt` has a row for that
   `fk_user_id` + `fk_receipt_id`; no new table. Already in the swagger copy. The web app reads it too.
3. **Gmail (read-only) for eReceipts:** needs a decision first because of Google's review
   (see `docs/gmail-integration.md`). If go: build `gmail/connect`, `callback`, `status`, `disconnect`
   on the Node service and the scanner that creates draft receipts.

# Mobile apps (iOS and Android)
Show the QuickBooks badge (`docs/mobile/quickbooks-badge.png`) on any receipt with
`quickbooks_linked = "1"`, always to the right of the "Received" and "Forwarded" badges when those show.
