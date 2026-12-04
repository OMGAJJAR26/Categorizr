import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSearchQuery, decodeBase64Url, extractMessage, findDate, findMerchant, findTotalCents,
  htmlToText, parseLooseDate, parseReceiptEmail, receiptFingerprint, MISCELLANEOUS,
  findPayment, findTaxes, findSubtotalCents, guessCategory, pickAttachment, brandDomain,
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

test("the card is read from the usual phrasings", () => {
  assert.deepEqual(findPayment("Paid with Visa ending in 4242"), { brand: "Visa", last4: "4242" });
  assert.deepEqual(findPayment("Payment method: Mastercard •••• 1111"), { brand: "MasterCard", last4: "1111" });
  assert.deepEqual(findPayment("AMEX *7777"), { brand: "American Express", last4: "7777" });
  assert.deepEqual(findPayment("VISA ************4242"), { brand: "Visa", last4: "4242" });
  assert.deepEqual(findPayment("Card ending in 9999"), { brand: "", last4: "9999" });
  assert.equal(findPayment("Order #12345 total $20.00"), null);
});

test("tax lines give a name, an amount and a rate when stated", () => {
  const t = findTaxes("Subtotal $20.00\nSales Tax (8.5%): $1.70\nGST $1.00\nTotal $22.70");
  assert.deepEqual(t, [
    { name: "Sales Tax", amountCents: 170, rate: "8.5" },
    { name: "GST", amountCents: 100, rate: "" },
  ]);
  assert.deepEqual(findTaxes("Tax $1.60"), [{ name: "Tax", amountCents: 160, rate: "" }]);
  assert.deepEqual(findTaxes("Total tax $3.00\nTax $3.00"), [{ name: "Tax", amountCents: 300, rate: "" }]); // one "Tax"
  assert.deepEqual(findTaxes("Taxes are included in the price"), []);
  assert.equal(findSubtotalCents("Sub-total $20.00"), 2000);
  assert.equal(findSubtotalCents("Total $20.00"), null);
});

test("a single tax line with a subtotal gets its rate worked out", () => {
  const r = parseReceiptEmail(
    { from: '"Shop" <a@shop.com>', subject: "Your receipt", dateHeader: "Sun, 08 Nov 2026 02:00:00 +0000", text: "Receipt\nSubtotal $20.00\nSales Tax $1.60\nTotal $21.60" },
    NOW,
  );
  assert.deepEqual(r.taxes, [{ name: "Sales Tax", amountCents: 160, rate: "8" }]);
  assert.equal(r.subtotalCents, 2000);
});

test("a first category guess comes from the shop and the email", () => {
  assert.equal(guessCategory("Uber", "Your trip", ""), "Transportation");
  assert.equal(guessCategory("Adobe", "Your receipt", "Creative Cloud subscription"), "Software");
  assert.equal(guessCategory("Delta", "Your itinerary", ""), "Travel");
  assert.equal(guessCategory("Joe's", "Receipt", "thanks for dining with us"), "Restaurants");
  assert.equal(guessCategory("Nobody", "Receipt", "thanks"), "");
});

test("only a real receipt file is kept as the attachment", () => {
  const a = (o) => ({ filename: "x.pdf", mimeType: "application/pdf", size: 50000, attachmentId: "id", inline: false, ...o });
  assert.equal(pickAttachment([]), null);
  assert.deepEqual(pickAttachment([a({ filename: "receipt.pdf" })]), { filename: "receipt.pdf", mimeType: "application/pdf", size: 50000, attachmentId: "id" });
  assert.equal(pickAttachment([a({ filename: "logo.png", mimeType: "image/png" })]), null); // a logo
  assert.equal(pickAttachment([a({ size: 2000 })]), null); // too small: a tracking pixel
  assert.equal(pickAttachment([a({ size: 20 * 1024 * 1024 })]), null); // too big
  assert.equal(pickAttachment([a({ inline: true })]), null); // inline picture
  assert.equal(pickAttachment([a({ mimeType: "application/zip" })]), null);
  assert.equal(pickAttachment([a({ mimeType: "application/octet-stream", filename: "invoice.PDF" })]).mimeType, "application/pdf");
  const best = pickAttachment([
    a({ filename: "photo.jpg", mimeType: "image/jpeg", size: 900000, attachmentId: "img" }),
    a({ filename: "invoice.pdf", size: 40000, attachmentId: "pdf" }),
  ]);
  assert.equal(best.attachmentId, "pdf"); // a PDF beats a bigger image
});

test("the shop's website is used for its logo, never a free mail or payment service", () => {
  assert.equal(brandDomain('"Uber" <noreply@uber.com>'), "uber.com");
  assert.equal(brandDomain("Adobe <mail@mail.adobe.com>"), "adobe.com");
  assert.equal(brandDomain("x@orders.shop.co.uk"), "shop.co.uk");
  assert.equal(brandDomain("me@gmail.com"), "");
  assert.equal(brandDomain('"PayPal" <service@paypal.com>'), "");
  assert.equal(brandDomain("nobody"), "");
});

test("a parsed email carries everything the app needs", () => {
  const msg = {
    id: "m9",
    payload: {
      mimeType: "multipart/mixed",
      headers: [
        { name: "From", value: '"Uber Receipts" <noreply@uber.com>' },
        { name: "Subject", value: "Your Friday trip receipt" },
        { name: "Date", value: "Sun, 08 Nov 2026 02:00:00 +0000" },
      ],
      parts: [
        { mimeType: "text/plain", body: { data: b64("Trip receipt\nDate: Nov 8, 2026\nFare $20.00\nTax $1.60\nTotal $21.60\nPaid with Visa ending in 4242") } },
        { mimeType: "application/pdf", filename: "receipt.pdf", body: { attachmentId: "att1", size: 60000 }, headers: [{ name: "Content-Disposition", value: "attachment" }] },
        { mimeType: "image/png", filename: "logo.png", body: { attachmentId: "att2", size: 90000 }, headers: [{ name: "Content-ID", value: "<logo>" }] },
      ],
    },
  };
  const r = parseReceiptEmail(extractMessage(msg), NOW);
  assert.equal(r.merchant, "Uber");
  assert.equal(r.domain, "uber.com");
  assert.deepEqual(r.payment, { brand: "Visa", last4: "4242" });
  assert.equal(r.taxes[0].name, "Tax");
  assert.equal(r.category, "Transportation");
  assert.equal(r.attachment.attachmentId, "att1");
});
