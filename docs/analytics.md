# Google Analytics (web app)

The web app reports anonymous usage to Google Analytics 4. Code: `Frontend/src/utils/analytics.js`.

## Turning it on

Analytics is **off until a Measurement ID is set**. Without one nothing is sent to Google.

1. In Google Analytics create a GA4 property with a **Web** data stream for the site, and copy the
   Measurement ID (`G-XXXXXXXXXX`).
2. In Vercel, project `categorizr-staging`, add the environment variable `VITE_GA_MEASUREMENT_ID`
   (Production) and redeploy. It is a public id, not a secret.
3. Check it in GA4 under Reports, Realtime.

## Privacy rules (enforced in the code)

- Users are identified only by their internal account number (GA4 User-ID). Never an email, name,
  merchant, receipt text or amount.
- Page paths are sent without query strings; receipt ids become `/receipt/:id`.
- Browsers that send Do Not Track are not tracked.
- Event values are short text, numbers or true/false only. The search box text is never sent.

## Events

| Event | When | Extra values |
| --- | --- | --- |
| `page_view` | Every screen change | `page_path` |
| `sign_up`, `login`, `logout` | Account actions | |
| `session_expired` | Signed out for being idle | |
| `add_receipt_opened` | Add Receipt window opened | `source` (toolbar, empty_state) |
| `receipt_created` | A receipt is saved for the first time | `has_image` |
| `receipt_updated`, `receipt_deleted` | Edit, delete | `count` (delete) |
| `receipt_scan_started` | Photos or files uploaded to scan | `count` |
| `receipt_forwarded` | A receipt is forwarded to someone | |
| `search_used` | Search box used (after a pause in typing) | |
| `filter_applied`, `sort_applied` | Filter or sort chosen | `filter` / `sort` |
| `report_generated` | A report is downloaded | `report_type`, `format` |
| `cards_menu_changed`, `cards_reordered`, `cards_order_reset` | Home cards customised | `card`, `visible` |
| `card_period_changed`, `card_yoy_toggled` | Home card M/Q/Y and YoY | `card`, `period`, `on` |
| `gmail_*` | Gmail connect, check, prompt and import | `count`, `attachments`, `reason` |
| `integration_connect_clicked`, `integration_disconnected` | QuickBooks / Gmail | `provider` |
| `quickbooks_receipt_synced` | Receipt sent to QuickBooks | |
| `statement_uploaded` | Bank or card statement uploaded | `kind`, `lines` |
| `statement_match_confirmed`, `statement_match_rejected` | A suggested match is accepted or refused | |
| `chat_message_sent` | A message sent to the assistant | |
| `feedback_popup_shown`, `feedback_submitted`, `feedback_dismissed` | Feedback prompt | `rating`, `has_message` |

Each event also carries `app_platform = web`, so web and mobile can be told apart if the mobile apps
report to the same property.
