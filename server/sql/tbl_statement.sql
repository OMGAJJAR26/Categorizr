-- Bank / credit-card statement ledger (same MySQL database as tbl_user).
-- The Node service also creates these tables on first use, so running this file is optional.
-- Money is stored in cents (integers). Dates are UNIX seconds at 12:00 UTC of the calendar day.

CREATE TABLE IF NOT EXISTS tbl_statement (
  id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
  fk_user_id    VARCHAR(64)  NOT NULL,
  account_label VARCHAR(120) NOT NULL,            -- matches the payment method, e.g. "Bank of America *9999"
  account_kind  VARCHAR(8)   NOT NULL,            -- card | bank
  filename      VARCHAR(200) NOT NULL DEFAULT '',
  period_start  BIGINT       NULL,
  period_end    BIGINT       NULL,
  opening_cents BIGINT       NULL,                -- NULL when the statement has no balance column
  closing_cents BIGINT       NULL,
  created_at    BIGINT       NOT NULL,
  KEY idx_user_created (fk_user_id, created_at)
) CHARACTER SET utf8mb4;

-- state: unmatched (no receipt yet) | needs_review (a receipt was suggested; the user confirms)
--        matched | no_receipt (the user excluded it) | deposit (money in; deposit_type says which kind)
CREATE TABLE IF NOT EXISTS tbl_statement_line (
  id            BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
  statement_id  BIGINT       NOT NULL,
  fk_user_id    VARCHAR(64)  NOT NULL,
  line_date     BIGINT       NOT NULL,
  description   VARCHAR(255) NOT NULL,
  category      VARCHAR(80)  NULL,
  txn_id        VARCHAR(80)  NULL,
  amount_cents  BIGINT       NOT NULL,            -- always positive
  direction     VARCHAR(3)   NOT NULL,            -- out (spend / withdrawal) | in (deposit / payment / refund)
  balance_cents BIGINT       NULL,
  state         VARCHAR(16)  NOT NULL DEFAULT 'unmatched',
  fk_receipt_id VARCHAR(64)  NULL,
  deposit_type  VARCHAR(16)  NULL,                -- income | refund | credit
  line_hash     CHAR(40)     NOT NULL,            -- so an overlapping statement never adds a line twice
  created_at    BIGINT       NOT NULL,
  UNIQUE KEY uq_user_line (fk_user_id, line_hash),
  KEY idx_statement (statement_id),
  KEY idx_user_receipt (fk_user_id, fk_receipt_id)
) CHARACTER SET utf8mb4;
