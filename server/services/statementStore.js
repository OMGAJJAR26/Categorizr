// server/services/statementStore.js
// MySQL storage for uploaded statements and their lines (see sql/tbl_statement.sql).
// Tables are created on first use. Everything is scoped to one user id.

import mysql from "mysql2/promise";
import { lineHashes } from "./statementValidate.js";

const STATEMENT = "tbl_statement";
const LINE = "tbl_statement_line";

let pool = null;
let ready = false;

function getPool() {
  if (!(process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME)) {
    throw new Error("MySQL is not configured (DB_HOST, DB_USER, DB_PASS, DB_NAME).");
  }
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
      supportBigNumbers: true,
      bigNumberStrings: false,
    });
  }
  return pool;
}

async function db() {
  const p = getPool();
  if (!ready) {
    await p.query(`CREATE TABLE IF NOT EXISTS ${STATEMENT} (
      id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, fk_user_id VARCHAR(64) NOT NULL,
      account_label VARCHAR(120) NOT NULL, account_kind VARCHAR(8) NOT NULL, filename VARCHAR(200) NOT NULL DEFAULT '',
      period_start BIGINT NULL, period_end BIGINT NULL, opening_cents BIGINT NULL, closing_cents BIGINT NULL,
      created_at BIGINT NOT NULL, KEY idx_user_created (fk_user_id, created_at)
    ) CHARACTER SET utf8mb4`);
    await p.query(`CREATE TABLE IF NOT EXISTS ${LINE} (
      id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, statement_id BIGINT NOT NULL, fk_user_id VARCHAR(64) NOT NULL,
      line_date BIGINT NOT NULL, description VARCHAR(255) NOT NULL, category VARCHAR(80) NULL, txn_id VARCHAR(80) NULL,
      amount_cents BIGINT NOT NULL, direction VARCHAR(3) NOT NULL, balance_cents BIGINT NULL,
      state VARCHAR(16) NOT NULL DEFAULT 'unmatched', fk_receipt_id VARCHAR(64) NULL, deposit_type VARCHAR(16) NULL,
      line_hash CHAR(40) NOT NULL, created_at BIGINT NOT NULL,
      UNIQUE KEY uq_user_line (fk_user_id, line_hash), KEY idx_statement (statement_id), KEY idx_user_receipt (fk_user_id, fk_receipt_id)
    ) CHARACTER SET utf8mb4`);
    ready = true;
  }
  return p;
}

const now = () => Math.floor(Date.now() / 1000);

const shapeLine = (r) => ({
  id: Number(r.id),
  date: Number(r.line_date),
  description: r.description,
  category: r.category || "",
  txnId: r.txn_id || "",
  amountCents: Number(r.amount_cents),
  direction: r.direction,
  balanceCents: r.balance_cents === null || r.balance_cents === undefined ? null : Number(r.balance_cents),
  state: r.state,
  receiptId: r.fk_receipt_id || null,
  depositType: r.deposit_type || null,
});

// Saves a statement and its lines. Lines already stored for this user (an overlapping upload) are
// skipped. Returns { statementId, inserted, duplicates }.
export async function createStatement(uid, { account, lines }) {
  const p = await db();
  const hashes = lineHashes(account.label, lines);
  const [res] = await p.query(
    `INSERT INTO ${STATEMENT} (fk_user_id, account_label, account_kind, filename, period_start, period_end, opening_cents, closing_cents, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [String(uid), account.label, account.kind, account.filename, account.periodStart, account.periodEnd, account.openingCents, account.closingCents, now()],
  );
  const statementId = res.insertId;
  const rows = lines.map((l, i) => [
    statementId, String(uid), l.date, l.description, l.category, l.txnId, l.amountCents, l.direction,
    l.balanceCents, l.direction === "in" ? "deposit" : "unmatched", hashes[i], now(),
  ]);
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const [r] = await p.query(
      `INSERT IGNORE INTO ${LINE} (statement_id, fk_user_id, line_date, description, category, txn_id, amount_cents, direction, balance_cents, state, line_hash, created_at) VALUES ?`,
      [rows.slice(i, i + 500)],
    );
    inserted += r.affectedRows;
  }
  if (inserted === 0) await p.query(`DELETE FROM ${STATEMENT} WHERE id = ? AND fk_user_id = ?`, [statementId, String(uid)]);
  return { statementId: inserted ? statementId : null, inserted, duplicates: lines.length - inserted };
}

export async function listStatements(uid) {
  const [rows] = await (await db()).query(
    `SELECT s.*,
            COUNT(l.id) AS line_count,
            SUM(l.state = 'matched') AS matched,
            SUM(l.state = 'needs_review') AS needs_review,
            SUM(l.state = 'unmatched') AS unmatched,
            SUM(l.state = 'no_receipt') AS no_receipt,
            SUM(l.state = 'deposit') AS deposits
       FROM ${STATEMENT} s LEFT JOIN ${LINE} l ON l.statement_id = s.id
      WHERE s.fk_user_id = ? GROUP BY s.id ORDER BY s.period_end DESC, s.id DESC`,
    [String(uid)],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    accountLabel: r.account_label,
    accountKind: r.account_kind,
    filename: r.filename,
    periodStart: r.period_start === null ? null : Number(r.period_start),
    periodEnd: r.period_end === null ? null : Number(r.period_end),
    openingCents: r.opening_cents === null ? null : Number(r.opening_cents),
    closingCents: r.closing_cents === null ? null : Number(r.closing_cents),
    counts: {
      lines: Number(r.line_count) || 0,
      matched: Number(r.matched) || 0,
      needsReview: Number(r.needs_review) || 0,
      unmatched: Number(r.unmatched) || 0,
      noReceipt: Number(r.no_receipt) || 0,
      deposits: Number(r.deposits) || 0,
    },
  }));
}

export async function getStatement(uid, id) {
  const p = await db();
  const [s] = await p.query(`SELECT * FROM ${STATEMENT} WHERE id = ? AND fk_user_id = ? LIMIT 1`, [Number(id), String(uid)]);
  if (!s?.[0]) return null;
  const [lines] = await p.query(`SELECT * FROM ${LINE} WHERE statement_id = ? AND fk_user_id = ? ORDER BY line_date, id`, [Number(id), String(uid)]);
  const r = s[0];
  return {
    id: Number(r.id),
    accountLabel: r.account_label,
    accountKind: r.account_kind,
    filename: r.filename,
    periodStart: r.period_start === null ? null : Number(r.period_start),
    periodEnd: r.period_end === null ? null : Number(r.period_end),
    openingCents: r.opening_cents === null ? null : Number(r.opening_cents),
    closingCents: r.closing_cents === null ? null : Number(r.closing_cents),
    lines: lines.map(shapeLine),
  };
}

export async function updateLines(uid, updates) {
  const p = await db();
  let changed = 0;
  for (const u of updates) {
    const [r] = await p.query(
      `UPDATE ${LINE} SET state = ?, fk_receipt_id = ?, deposit_type = ? WHERE id = ? AND fk_user_id = ?`,
      [u.state, u.receiptId, u.depositType, u.id, String(uid)],
    );
    changed += r.affectedRows;
  }
  return changed;
}

export async function deleteStatement(uid, id) {
  const p = await db();
  const [s] = await p.query(`SELECT id FROM ${STATEMENT} WHERE id = ? AND fk_user_id = ? LIMIT 1`, [Number(id), String(uid)]);
  if (!s?.[0]) return false;
  await p.query(`DELETE FROM ${LINE} WHERE statement_id = ? AND fk_user_id = ?`, [Number(id), String(uid)]);
  await p.query(`DELETE FROM ${STATEMENT} WHERE id = ? AND fk_user_id = ?`, [Number(id), String(uid)]);
  return true;
}

// Receipts that a statement line is matched to (drives the "Matched" label on the receipt list).
export async function matchedReceiptIds(uid) {
  const [rows] = await (await db()).query(
    `SELECT DISTINCT fk_receipt_id FROM ${LINE} WHERE fk_user_id = ? AND state = 'matched' AND fk_receipt_id IS NOT NULL`,
    [String(uid)],
  );
  return rows.map((r) => String(r.fk_receipt_id));
}
