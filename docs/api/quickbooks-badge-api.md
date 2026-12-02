# QuickBooks badge on mobile: what the backend must change

**Goal:** the iOS and Android apps show the QuickBooks badge on receipts that were synced to
QuickBooks from the web app. To do that, every receipt the apps get must say whether it is synced.

## 1. The new field

| Key | Type | Values | Always present? |
| --- | --- | --- | --- |
| `quickbooks_linked` | string | `"1"` synced to QuickBooks, `"0"` not synced | Yes, never null or missing |

**Condition:** `"1"` if a row exists in `tbl_quickbooks_linked_receipt` where
`fk_user_id` = the receipt's owner **and** `fk_receipt_id` = the receipt's `id`; otherwise `"0"`.

It is **read-only**. If an app sends `quickbooks_linked` in a request body, ignore it. Only the web
app's QuickBooks sync changes it.

## 2. Where the data already is (no new table)
`tbl_quickbooks_linked_receipt`, same MySQL database as `tbl_user`:

| Column | Type | Meaning |
| --- | --- | --- |
| `fk_user_id` | VARCHAR(64) | Categorizr user id (`tbl_user.id`) |
| `fk_receipt_id` | VARCHAR(64) | Categorizr receipt id |
| `purchase_id` | VARCHAR(64) | QuickBooks purchase id (not needed for the badge) |
| `created_at` | BIGINT | UNIX seconds |

Unique key on (`fk_user_id`, `fk_receipt_id`). The Node service adds a row when the user syncs a
receipt to QuickBooks and removes it when the user unlinks it or deletes the QuickBooks expense.

## 3. End points to change
Add the field to **every receipt object** in these responses. Request parameters do not change.

| End point | Response | Change |
| --- | --- | --- |
| `GET /user/getreceiptfromdatev1` | array of `UserReceiptv1` | add `quickbooks_linked` to each item (**the web app uses this one**) |
| `GET /user/getreceiptfromdate` | array of `UserReceipt` | add to each item |
| `GET /user/getuserreceipt` | array of `UserReceipt` | add to each item |
| `GET /user/getunreaduserreceipt` | array of `UserReceipt` | add to each item |
| `GET /user/getreceipthistory` | array of `UserReceipt` | add to each item, using the receipt id passed in `fk_receipt_id` |
| `POST /receipt/addReceiptv1` | `UserReceiptv1` | add to the returned receipt (it is `"0"` for a new receipt) |
| `PUT /receipt/updateReceiptv1` | `UserReceiptv1` | add to the returned receipt (look it up; editing does not change it) |

If the mobile apps use other end points that return receipts, add it there as well.

## 4. How to get it (one query, no extra requests per receipt)
Join once when you load the receipts. The table and column names of the receipts table are yours to fill in:

```sql
SELECT r.*,
       IF(q.fk_receipt_id IS NULL, '0', '1') AS quickbooks_linked
FROM   <receipts table> r
LEFT JOIN tbl_quickbooks_linked_receipt q
       ON q.fk_user_id    = r.fk_user_id
      AND q.fk_receipt_id = CAST(r.id AS CHAR)
WHERE  ...your existing conditions...;
```

(`fk_receipt_id` is text and the receipt `id` is probably a number, so cast one side. Check the
two columns use the same collation.)

## 5. Example
Before:
```json
{ "id": "1042", "storeName": "Home Depot", "purchasePrice": "86.40", "receipt_forwarded": "0" }
```
After, for a receipt synced to QuickBooks:
```json
{ "id": "1042", "storeName": "Home Depot", "purchasePrice": "86.40", "receipt_forwarded": "0", "quickbooks_linked": "1" }
```
After, for a receipt that is not synced: the same, with `"quickbooks_linked": "0"`.

## 6. Cases to be aware of
- A **forwarded or received copy** of a receipt has its own receipt id. It is `"1"` only if that copy
  itself was synced; it does not inherit the original's flag.
- If a receipt is deleted in Categorizr, its row in `tbl_quickbooks_linked_receipt` may stay behind.
  That is harmless: no receipt has that id any more.
- If the user disconnects QuickBooks on the web, the web app clears its own record on that device but
  the server rows stay unless the Node service removes them. Decide whether rows should be deleted on
  disconnect; if so the badge disappears on mobile too.

## 7. How to check it
1. Pick a receipt that was never synced: `quickbooks_linked` is `"0"` in every end point above.
2. Sync a receipt from the web app (receipt → Integrate → QuickBooks): the same receipt now returns
   `"1"` from `getreceiptfromdatev1` and the other list end points.
3. Unlink it on the web: it returns `"0"` again.
4. The web app already reads the field, so the badge should also appear on a second browser or
   device where the user never synced it.

## 8. Swagger and mobile
- `docs/api/categorizerswagger.yaml` already has `quickbooks_linked` on `UserReceipt` and
  `UserReceiptv1` (or add `quickbooks-linked-property.yaml` if the live file has changed).
- **Mobile apps:** show `docs/mobile/quickbooks-badge.png` on any receipt with
  `quickbooks_linked = "1"`, always to the right of the "Received" and "Forwarded" badges when those show.
