import test from "node:test";
import assert from "node:assert/strict";
import { buildStatementLines, detectColumns, parseCsvText, parseMoney, parseStatementDate } from "./statementCsv.js";

const day = (s) => new Date(s * 1000).toISOString().slice(0, 10);

test("CSV text: quotes, commas inside quotes, CRLF, BOM and tabs", () => {
  const rows = parseCsvText('﻿Date,Description,Amount\r\n9/21/2026,"WALMART, INC ""SUPER""",-499.95\r\n\r\n9/26/2026,Walgreens,-10.50\r\n');
  assert.deepEqual(rows[0], ["Date", "Description", "Amount"]);
  assert.equal(rows[1][1], 'WALMART, INC "SUPER"');
  assert.equal(rows.length, 3);
  assert.deepEqual(parseCsvText("a\tb\tc\n1\t2\t3"), [["a", "b", "c"], ["1", "2", "3"]]);
});

test("money in the shapes banks use", () => {
  assert.equal(parseMoney("$1,234.50"), 123450);
  assert.equal(parseMoney("-5.90"), -590);
  assert.equal(parseMoney("(250.00)"), -25000);
  assert.equal(parseMoney("5.90 CR"), 590);
  assert.equal(parseMoney("5.90-"), -590);
  assert.equal(parseMoney("+12"), 1200);
  assert.equal(parseMoney(""), null);
  assert.equal(parseMoney("n/a"), null);
  assert.equal(parseMoney("12.3.4"), null);
});

test("dates in the shapes banks use", () => {
  assert.equal(day(parseStatementDate("9/21/2026")), "2026-09-21");
  assert.equal(day(parseStatementDate("09/21/26")), "2026-09-21");
  assert.equal(day(parseStatementDate("2026-09-21")), "2026-09-21");
  assert.equal(day(parseStatementDate("Sep 21, 2026")), "2026-09-21");
  assert.equal(day(parseStatementDate("21 Sep 2026")), "2026-09-21");
  assert.equal(day(parseStatementDate("Sep 21", 2026)), "2026-09-21");
  assert.equal(parseStatementDate("Sep 21"), null);
  assert.equal(parseStatementDate("13/45/2026"), null);
  assert.equal(parseStatementDate("Transaction Date"), null);
});

test("columns are found by header name, and essentials are required", () => {
  assert.deepEqual(detectColumns(["Posting Date", "Merchant/Description", "Category", "Transaction ID", "Amount", "Balance"]), {
    date: 0, description: 1, category: 2, txnId: 3, amount: 4, balance: 5,
  });
  assert.equal(detectColumns(["Date", "Amount"]), null);
  assert.equal(detectColumns(["Foo", "Bar"]), null);
});

test("credit card file, purchases negative: spend is detected and the order is oldest first", () => {
  const rows = parseCsvText(
    ["Transaction Date,Description,Category,Amount",
      "09/30/2026,MCDONALDS,Restaurant,-5.90",
      "09/27/2026,THE HOME DEPOT #4512,Home Improvement,-250.00",
      "09/26/2026,WALGREENS,Pharmacy,-10.50",
      "09/22/2026,PAYMENT THANK YOU,,500.00",
      "09/21/2026,WALMART,Retail,-499.95"].join("\n"),
  );
  const r = buildStatementLines(rows, { kind: "card" });
  assert.equal(r.ok, true);
  assert.equal(r.spendSign, "negative");
  assert.equal(r.lines[0].description, "WALMART");
  assert.equal(r.lines.at(-1).description, "MCDONALDS");
  assert.equal(r.lines.find((l) => l.description.startsWith("PAYMENT")).direction, "in");
  assert.equal(r.lines[0].amountCents, 49995);
  assert.equal(r.lines[0].direction, "out");
  assert.equal(r.hasCategory, true);
  assert.equal(r.hasTxnId, false);
  assert.equal(r.hasBalance, false);
  assert.equal(r.openingCents, null);
});

test("credit card file, purchases positive (Amex style), and the override", () => {
  const rows = parseCsvText("Date,Description,Amount\n09/21/2026,WALMART,499.95\n09/26/2026,WALGREENS,10.50\n09/28/2026,PAYMENT,-500.00");
  const auto = buildStatementLines(rows, { kind: "card" });
  assert.equal(auto.spendSign, "positive");
  assert.equal(auto.lines[0].direction, "out");
  const flipped = buildStatementLines(rows, { kind: "card", spendSign: "negative" });
  assert.equal(flipped.lines.find((l) => l.description === "PAYMENT").direction, "out");
});

test("bank file with Withdrawal / Deposit / Balance columns gives opening and closing balance", () => {
  const rows = parseCsvText(
    ["Date,Description,Transaction ID,Withdrawal,Deposit,Balance",
      "09/21/2026,Best Buy,2772,$499.95,,$500.05",
      "09/26/2026,McDonalds,2773,$9.78,,$490.27",
      "09/30/2026,Pay Deposit,2776,,\"$1,200.00\",\"$1,690.27\""].join("\n"),
  );
  const r = buildStatementLines(rows, { kind: "bank" });
  assert.equal(r.ok, true);
  assert.equal(r.lines[0].direction, "out");
  assert.equal(r.lines[2].direction, "in");
  assert.equal(r.lines[2].amountCents, 120000);
  assert.equal(r.openingCents, 100000); // 500.05 + 499.95
  assert.equal(r.closingCents, 169027);
  assert.equal(r.hasTxnId, true);
  assert.equal(r.hasBalance, true);
});

test("bank file with one signed Amount column: negative is a withdrawal", () => {
  const rows = parseCsvText("Date,Description,Amount\n09/21/2026,Best Buy,-499.95\n09/30/2026,Payroll,1200.00");
  const r = buildStatementLines(rows, { kind: "bank" });
  assert.equal(r.lines[0].direction, "out");
  assert.equal(r.lines[1].direction, "in");
});

test("junk rows are skipped; unreadable files are refused", () => {
  const rows = parseCsvText("Account,9999\nDate,Description,Amount\n09/21/2026,Best Buy,-5.00\nTotal,,\n,,\nnot a date,Foo,-1.00");
  const r = buildStatementLines(rows, { kind: "bank" });
  assert.equal(r.ok, true);
  assert.equal(r.lines.length, 1);
  assert.equal(r.skipped, 2);
  assert.equal(buildStatementLines(parseCsvText("hello,world\n1,2"), {}).error, "no_columns");
  assert.equal(buildStatementLines(parseCsvText("Date,Description,Amount\nfoo,bar,baz"), {}).error, "no_lines");
});
