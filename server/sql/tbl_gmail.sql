-- Gmail eReceipt import (same MySQL database as tbl_user). The Node service also creates
-- these tables on first use (CREATE TABLE IF NOT EXISTS), so running this file is optional.

CREATE TABLE IF NOT EXISTS tbl_gmail_connection (
  fk_user_id        VARCHAR(64)  NOT NULL PRIMARY KEY,
  email             VARCHAR(255) NOT NULL,
  refresh_token_enc TEXT         NOT NULL,          -- AES-256-GCM; never stored in plain text
  last_scan_at      BIGINT       NOT NULL DEFAULT 0, -- UNIX seconds
  created_at        BIGINT       NOT NULL
) CHARACTER SET utf8mb4;

-- One row per Gmail message ever looked at, so nothing is imported twice.
-- state: skipped (not a usable receipt) | claimed (handed to the web app) | imported | duplicate
CREATE TABLE IF NOT EXISTS tbl_gmail_imported_message (
  id               BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
  fk_user_id       VARCHAR(64)  NOT NULL,
  gmail_message_id VARCHAR(64)  NOT NULL,
  state            VARCHAR(16)  NOT NULL,
  fingerprint      VARCHAR(255) NULL,               -- merchant|day|cents, to catch the same receipt in two emails
  fk_receipt_id    VARCHAR(64)  NULL,               -- the Categorizr receipt created from it
  created_at       BIGINT       NOT NULL,
  UNIQUE KEY uq_user_message (fk_user_id, gmail_message_id),
  KEY idx_user_fingerprint (fk_user_id, fingerprint),
  KEY idx_user_receipt (fk_user_id, fk_receipt_id)
) CHARACTER SET utf8mb4;
