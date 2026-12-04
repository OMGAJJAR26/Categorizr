// server/services/gmailStore.js
//
// MySQL storage for the Gmail import: the connection (with the refresh token encrypted) and
// the list of Gmail messages already handled, so a receipt is never imported twice.
// Tables are described in server/sql/tbl_gmail.sql and created on first use.

import crypto from "crypto";
import mysql from "mysql2/promise";

const CONNECTION = "tbl_gmail_connection";
const MESSAGES = "tbl_gmail_imported_message";
// A message handed to the web app but never confirmed (tab closed) is offered again after this.
export const CLAIM_TIMEOUT_SECONDS = 15 * 60;

let pool = null;
let ready = false;

export const isGmailStoreConfigured = () =>
  Boolean(process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME);

function getPool() {
  if (!isGmailStoreConfigured()) throw new Error("MySQL is not configured (DB_HOST, DB_USER, DB_PASS, DB_NAME).");
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      waitForConnections: true,
      connectionLimit: 5,
      charset: "utf8mb4",
      connectTimeout: 8000,
    });
  }
  return pool;
}

async function db() {
  const p = getPool();
  if (!ready) {
    await p.query(`CREATE TABLE IF NOT EXISTS ${CONNECTION} (
      fk_user_id VARCHAR(64) NOT NULL PRIMARY KEY, email VARCHAR(255) NOT NULL,
      refresh_token_enc TEXT NOT NULL, last_scan_at BIGINT NOT NULL DEFAULT 0, created_at BIGINT NOT NULL
    ) CHARACTER SET utf8mb4`);
    await p.query(`CREATE TABLE IF NOT EXISTS ${MESSAGES} (
      id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, fk_user_id VARCHAR(64) NOT NULL,
      gmail_message_id VARCHAR(64) NOT NULL, state VARCHAR(16) NOT NULL, fingerprint VARCHAR(255) NULL,
      fk_receipt_id VARCHAR(64) NULL, created_at BIGINT NOT NULL,
      UNIQUE KEY uq_user_message (fk_user_id, gmail_message_id),
      KEY idx_user_fingerprint (fk_user_id, fingerprint), KEY idx_user_receipt (fk_user_id, fk_receipt_id)
    ) CHARACTER SET utf8mb4`);
    ready = true;
  }
  return p;
}

const now = () => Math.floor(Date.now() / 1000);

// ── Refresh-token encryption (AES-256-GCM) ──────────────────────────────────────────────

function key() {
  const secret = process.env.GMAIL_TOKEN_KEY;
  if (!secret || secret.length < 16) throw new Error("GMAIL_TOKEN_KEY is not set (use a long random string).");
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptToken(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}

export function decryptToken(stored) {
  const [iv, tag, body] = String(stored).split(".").map((s) => Buffer.from(s, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

// ── Connection ──────────────────────────────────────────────────────────────────────────

export async function getConnection(uid) {
  const [rows] = await (await db()).query(`SELECT * FROM ${CONNECTION} WHERE fk_user_id = ? LIMIT 1`, [String(uid)]);
  return rows?.[0] || null;
}

export async function saveConnection(uid, email, refreshToken) {
  await (await db()).query(
    `INSERT INTO ${CONNECTION} (fk_user_id, email, refresh_token_enc, last_scan_at, created_at)
     VALUES (?, ?, ?, 0, ?)
     ON DUPLICATE KEY UPDATE email = VALUES(email), refresh_token_enc = VALUES(refresh_token_enc), last_scan_at = 0`,
    [String(uid), email, encryptToken(refreshToken), now()],
  );
}

export async function deleteConnection(uid) {
  await (await db()).query(`DELETE FROM ${CONNECTION} WHERE fk_user_id = ?`, [String(uid)]);
}

export async function setLastScan(uid, seconds = now()) {
  await (await db()).query(`UPDATE ${CONNECTION} SET last_scan_at = ? WHERE fk_user_id = ?`, [seconds, String(uid)]);
}

// ── Messages ────────────────────────────────────────────────────────────────────────────

// Which of these Gmail ids were already handled (so they are not fetched again)?
export async function knownMessageIds(uid, ids) {
  if (!ids.length) return new Set();
  const [rows] = await (await db()).query(
    `SELECT gmail_message_id FROM ${MESSAGES}
      WHERE fk_user_id = ? AND gmail_message_id IN (?)
        AND NOT (state = 'claimed' AND created_at < ?)`,
    [String(uid), ids, now() - CLAIM_TIMEOUT_SECONDS],
  );
  return new Set(rows.map((r) => r.gmail_message_id));
}

export async function recordSkipped(uid, messageId) {
  await (await db()).query(
    `INSERT IGNORE INTO ${MESSAGES} (fk_user_id, gmail_message_id, state, created_at) VALUES (?, ?, 'skipped', ?)`,
    [String(uid), messageId, now()],
  );
}

// Reserve a message for the web app. Returns { claimId } when it is new, or { duplicate: true }
// when the same receipt (shop, day, amount) was already imported, so the user never sees it twice.
export async function claimMessage(uid, messageId, fingerprint) {
  const p = await db();
  const [same] = await p.query(
    `SELECT id FROM ${MESSAGES}
      WHERE fk_user_id = ? AND fingerprint = ? AND gmail_message_id <> ?
        AND (state = 'imported' OR (state = 'claimed' AND created_at >= ?)) LIMIT 1`,
    [String(uid), fingerprint, messageId, now() - CLAIM_TIMEOUT_SECONDS],
  );
  if (same?.[0]) {
    await p.query(
      `INSERT IGNORE INTO ${MESSAGES} (fk_user_id, gmail_message_id, state, fingerprint, created_at) VALUES (?, ?, 'duplicate', ?, ?)`,
      [String(uid), messageId, fingerprint, now()],
    );
    return { duplicate: true };
  }
  // New message: INSERT IGNORE tells us (affectedRows 1 vs 0) whether this request won it.
  const [ins] = await p.query(
    `INSERT IGNORE INTO ${MESSAGES} (fk_user_id, gmail_message_id, state, fingerprint, created_at) VALUES (?, ?, 'claimed', ?, ?)`,
    [String(uid), messageId, fingerprint, now()],
  );
  if (ins.affectedRows === 1) return { claimId: ins.insertId };
  // Already known. A claim that was never confirmed (tab closed) is taken over once it is stale;
  // anything else (imported, skipped, or a live claim held by another tab) is not ours.
  const [upd] = await p.query(
    `UPDATE ${MESSAGES} SET created_at = ?, fingerprint = ?
      WHERE fk_user_id = ? AND gmail_message_id = ? AND state = 'claimed' AND created_at < ?`,
    [now(), fingerprint, String(uid), messageId, now() - CLAIM_TIMEOUT_SECONDS],
  );
  if (upd.affectedRows === 1) {
    const [row] = await p.query(`SELECT id FROM ${MESSAGES} WHERE fk_user_id = ? AND gmail_message_id = ? LIMIT 1`, [String(uid), messageId]);
    return { claimId: row?.[0]?.id };
  }
  return { taken: true };
}

export async function markImported(uid, claimId, receiptId) {
  const [res] = await (await db()).query(
    `UPDATE ${MESSAGES} SET state = 'imported', fk_receipt_id = ? WHERE id = ? AND fk_user_id = ? AND state = 'claimed'`,
    [String(receiptId), Number(claimId), String(uid)],
  );
  return res.affectedRows > 0;
}

// The web app could not create the receipt: forget the claim so a later scan tries again.
export async function releaseClaim(uid, claimId) {
  await (await db()).query(`DELETE FROM ${MESSAGES} WHERE id = ? AND fk_user_id = ? AND state = 'claimed'`, [Number(claimId), String(uid)]);
}

export async function importedReceiptIds(uid) {
  const [rows] = await (await db()).query(
    `SELECT fk_receipt_id FROM ${MESSAGES} WHERE fk_user_id = ? AND state = 'imported' AND fk_receipt_id IS NOT NULL AND fk_receipt_id <> '0'`,
    [String(uid)],
  );
  return rows.map((r) => String(r.fk_receipt_id));
}
