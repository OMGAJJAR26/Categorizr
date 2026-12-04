import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSearchQuery, decodeBase64Url, extractMessage, findDate, findMerchant, findTotalCents,
  htmlToText, parseLooseDate, parseReceiptEmail, receiptFingerprint, MISCELLANEOUS,
} from "./gmailParser.js";

const NOW = Date.UTC(2026, 11, 4); // 4 Dec 2026
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const day = (sec) => new Date(sec * 1000).toISOString().slice(0, 10);

test("the Gmail search asks for receipt-like mail from the last N days", () => {
  const q = buildSearchQuery(30);
  assert.match(q, /subject:\(/);
  assert.match(q, /receipt/);
  assert.match(q, /newer_than:30d/);
  assert.match(q, /-category:promotions/);
});

test("html becomes readable text", () => {
  const t = htmlToText("<style>p{}</style><p>Total&nbsp;&amp; tax</p><table><tr><td>Total</td><td>$23.40</td></tr></table>");
  assert.match(t, /Total & tax/);
  assert.match(t, /Total \$23\.40/);
  assert.doesNotMatch(t, /<|p\{/);
});

test("the total is the labelled total, not the subtotal or a stray price", () => {
  const text = "Items\nSubtotal $20.00\nTax $1.60\nTotal $21.60\nSave $5 on your next order";
  assert.equal(findTotalCents(text), 2160);
  assert.equal(findTotalCents("Grand total\n$1,234.50"), 123450);
  assert.equal(findTotalCents("Total: $312.40\nTotal savings $10.00"), 31240);
  assert.equal(findTotalCents("Amount paid $9.99\nTotal $0.00 due"), 999); // strong label wins
  assert.equal(findTotalCents("Thanks! Here is $5 off"), null);
  assert.equal(findTotalCents("Subtotal $20.00"), null);
});

test("dates read the common formats and reject nonsense", () => {
  assert.equal(day(parseLooseDate("Nov 8, 2026", NOW)), "2026-11-08");
  assert.equal(day(parseLooseDate("November 8th, 2026", NOW)), "2026-11-08");
  assert.equal(day(parseLooseDate("8 Nov 2026", NOW)), "2026-11-08");
  assert.equal(day(parseLooseDate("11/08/2026", NOW)), "2026-11-08");
  assert.equal(day(parseLooseDate("2026-11-08", NOW)), "2026-11-08");
  assert.equal(parseLooseDate("Feb 31, 2026", NOW), null);
  assert.equal(parseLooseDate("Jan 5, 2030", NOW), null); // future
  assert.equal(parseLooseDate("Jan 5, 1990", NOW), null); // before 2001
});

test("the date comes from the body label, else from the email's own date", () => {
  assert.equal(day(findDate("Order date: Nov 7, 2026\nTotal $5", "Tue, 10 Nov 2026 10:00:00 +0000", NOW)), "2026-11-07");
  assert.equal(day(findDate("no label here", "Tue, 10 Nov 2026 10:00:00 +0000", NOW)), "2026-11-10");
  assert.equal(findDate("nothing", "", NOW), null);
});

test("merchant names are cleaned up", () => {
  assert.equal(findMerchant('"Uber Receipts" <noreply@uber.com>', "Your Tuesday trip"), "Uber");
  assert.equal(findMerchant('"Amazon.com" <auto-confirm@amazon.com>', "Your order"), "Amazon");
  assert.equal(findMerchant("Adobe <mail@mail.adobe.com>", "Your receipt"), "Adobe");
  assert.equal(findMerchant("orders@delta.com", "Receipt"), "Delta");
  assert.equal(findMerchant('"" <noreply@mail.bbc.co.uk>', "Receipt"), "Bbc");
  assert.equal(findMerchant("", ""), MISCELLANEOUS);
  assert.equal(findMerchant('"Receipts" <noreply@>', "x"), MISCELLANEOUS);
});

test("a processor's receipt takes the merchant from the subject", () => {
  assert.equal(findMerchant('"PayPal" <service@paypal.com>', "Receipt for your payment to Joe's Coffee Shop"), "Joe's Coffee Shop");
  assert.equal(findMerchant('"Square" <receipts@squareup.com>', "Receipt from Joe's Coffee: $4.50"), "Joe's Coffee");
});

test("the shop named in the subject wins over the sender", () => {
  assert.equal(findMerchant('"Om Gajjar" <om@gmail.com>', "Your receipt from Test Coffee"), "Test Coffee");
  assert.equal(findMerchant('"Amazon.com" <auto-confirm@amazon.com>', "Your order from Amazon.com"), "Amazon");
  assert.equal(findMerchant('"Acme Store" <noreply@acme.com>', "Your order from us"), "Acme"); // "us" is not a shop
  assert.equal(findMerchant('"Acme Store" <noreply@acme.com>', "Order #123 confirmation"), "Acme");
  assert.equal(findMerchant('"Om Gajjar" <om@gmail.com>', "Your receipt"), "Om Gajjar");
});

test("a full receipt email is parsed into date, merchant and total", () => {
  const r = parseReceiptEmail(
    {
      from: '"Uber Receipts" <noreply@uber.com>',
      subject: "Your Friday evening trip with Uber",
      dateHeader: "Sun, 08 Nov 2026 02:00:00 +0000",
      text: "Thanks for riding\nTrip receipt\nDate: Nov 8, 2026\nFare $20.40\nTotal $23.40",
    },
    NOW,
  );
  assert.equal(r.merchant, "Uber");
  assert.equal(r.total, "23.40");
  assert.equal(day(r.date), "2026-11-08");
  assert.equal(r.fingerprint, "uber|2026-11-08|2340");
});

test("emails that are not usable receipts are skipped", () => {
  const base = { from: "Shop <a@shop.com>", dateHeader: "Sun, 08 Nov 2026 02:00:00 +0000" };
  assert.equal(parseReceiptEmail({ ...base, subject: "Weekend sale 30% off", text: "Big sale! Total savings $50" }, NOW), null);
  assert.equal(parseReceiptEmail({ ...base, subject: "Your receipt", text: "Thanks, receipt attached." }, NOW), null); // no total
  assert.equal(parseReceiptEmail({ ...base, subject: "Refund for your order", text: "Total $10.00" }, NOW), null);
  assert.equal(parseReceiptEmail({ ...base, subject: "Security alert", text: "receipt Total $10.00" }, NOW), null);
  assert.equal(parseReceiptEmail({ ...base, subject: "Your receipt", text: "Receipt\nTotal €25.00" }, NOW), null); // other currency
});

test("an unknown sender is filed under Miscellaneous", () => {
  const r = parseReceiptEmail({ from: "", subject: "Your receipt", dateHeader: "Sun, 08 Nov 2026 02:00:00 +0000", text: "Receipt\nTotal $12.00" }, NOW);
  assert.equal(r.merchant, MISCELLANEOUS);
});

test("the same shop, day and amount give the same fingerprint", () => {
  const sec = Math.floor(Date.UTC(2026, 10, 8, 12) / 1000);
  assert.equal(receiptFingerprint("Home Depot", sec, 8640), receiptFingerprint("home-depot", sec + 3600, 8640));
  assert.notEqual(receiptFingerprint("Home Depot", sec, 8640), receiptFingerprint("Home Depot", sec, 8641));
});

test("a Gmail message is flattened to headers and text", () => {
  const msg = {
    id: "m1",
    payload: {
      mimeType: "multipart/alternative",
      headers: [
        { name: "From", value: "Adobe <mail@adobe.com>" },
        { name: "Subject", value: "Your receipt" },
        { name: "Date", value: "Tue, 03 Nov 2026 10:00:00 +0000" },
      ],
      parts: [
        { mimeType: "text/html", body: { data: b64("<p>Receipt</p><p>Total $22.99</p>") } },
        { mimeType: "application/pdf", filename: "invoice.pdf", body: { attachmentId: "a1" } },
      ],
    },
  };
  const m = extractMessage(msg);
  assert.equal(m.from, "Adobe <mail@adobe.com>");
  assert.equal(m.hasAttachment, true);
  assert.match(m.text, /Total \$22\.99/);
  assert.equal(decodeBase64Url(b64("héllo")), "héllo");
  assert.equal(parseReceiptEmail(m, NOW).total, "22.99");
});
