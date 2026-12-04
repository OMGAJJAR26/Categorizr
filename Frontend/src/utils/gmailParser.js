// Frontend/src/utils/gmailParser.js
//
// Turns a Gmail message into the three things a Categorizr receipt needs: the date, the
// merchant and the total. Pure functions only (no network, no database), so they are
// unit-tested in gmailParser.test.js. It runs in the browser: the web app reads the
// user's Gmail directly (see api/gmailClient.js).
//
// An email is accepted only when a TOTAL can be found, because a receipt without an amount is
// of no use. The merchant falls back to "Miscellaneous" and the date to the email's own date.
//
// Only US dollar amounts are read for now; emails in other currencies are skipped rather than
// stored with a wrong amount.

export const MISCELLANEOUS = "Miscellaneous";

// ── Gmail search ────────────────────────────────────────────────────────────────────────

// The search sent to Gmail: receipt-looking mail from the last `days` days, not promotions.
export function buildSearchQuery(days = 30) {
  const subjects = [
    "receipt", "\"your order\"", "\"order confirmation\"", "invoice", "\"payment received\"",
    "\"thanks for your purchase\"", "\"thank you for your order\"", "\"your ride\"", "\"your trip\"",
    "\"payment confirmation\"", "\"you paid\"",
  ];
  return `subject:(${subjects.join(" OR ")}) -category:promotions -category:social newer_than:${Math.max(1, Math.floor(days))}d`;
}

// ── Message to text ─────────────────────────────────────────────────────────────────────

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", ndash: "-", mdash: "-", rsquo: "'", lsquo: "'", ldquo: "\"", rdquo: "\"", dollar: "$" };

export function decodeEntities(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, name) => (ENTITIES[name.toLowerCase()] ?? m));
}

export function htmlToText(html) {
  return decodeEntities(
    String(html)
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|li|h[1-6]|table|section)>/gi, "\n")
      .replace(/<\/(td|th)>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\u034f/g, "")
    .replace(/[ \t\u00a0\u200b\u200c]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function decodeBase64Url(data) {
  if (!data) return "";
  const b64 = String(data).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// Gmail "messages.get?format=full" -> { id, from, subject, dateHeader, text, hasAttachment }
export function extractMessage(msg) {
  const headers = {};
  (msg?.payload?.headers || []).forEach((h) => {
    headers[String(h.name).toLowerCase()] = h.value;
  });
  let plain = "";
  let html = "";
  let hasAttachment = false;
  const attachments = [];
  const walk = (part) => {
    if (!part) return;
    const type = String(part.mimeType || "").toLowerCase();
    if (part.filename) {
      hasAttachment = true;
      const partHeaders = {};
      (part.headers || []).forEach((h) => {
        partHeaders[String(h.name).toLowerCase()] = String(h.value || "");
      });
      if (part.body?.attachmentId) {
        attachments.push({
          filename: part.filename,
          mimeType: type,
          size: Number(part.body.size) || 0,
          attachmentId: part.body.attachmentId,
          inline: !!partHeaders["content-id"] && !/attachment/i.test(partHeaders["content-disposition"] || ""),
        });
      }
    }
    if (part.body?.data) {
      if (type === "text/plain") plain += `${decodeBase64Url(part.body.data)}\n`;
      else if (type === "text/html") html += `${decodeBase64Url(part.body.data)}\n`;
    }
    (part.parts || []).forEach(walk);
  };
  walk(msg?.payload);
  const text = plain.trim().length >= 40 ? plain.trim() : htmlToText(html || plain);
  return {
    id: msg?.id || "",
    from: headers.from || "",
    subject: headers.subject || "",
    dateHeader: headers.date || "",
    text,
    hasAttachment,
    attachments,
  };
}

// ── Total ───────────────────────────────────────────────────────────────────────────────

const AMOUNT_RE = /(?:US\s?)?\$\s?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{2})?)|\bUSD\s?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{2})?)/i;
const OTHER_CURRENCY_RE = /[€£¥₹]|\b(?:EUR|GBP|CAD|AUD|INR|JPY)\b/;

const STRONG_LABELS =
  /(grand total|total charged|total paid|amount paid|amount charged|total amount|order total|total due|amount due|you paid|payment amount|total payment|total \(usd\)|total usd)/i;
const WEAK_LABEL = /\btotal\b/i;
const NOT_A_TOTAL = /(sub\s?-?total|total savings|total tax|tax total|total discount|total items|total qty|total quantity|total points|total rewards)/i;

const toCents = (raw) => Math.round(parseFloat(String(raw).replace(/,/g, "")) * 100);

function amountIn(text) {
  const m = AMOUNT_RE.exec(text);
  if (!m) return null;
  const cents = toCents(m[1] ?? m[2]);
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}

// The receipt total in cents, or null. Prefers a clearly labelled total ("Grand total",
// "Amount paid" ...), then a plain "Total"; the last such line wins because totals come last.
export function findTotalCents(text) {
  const lines = String(text).split("\n").map((l) => l.trim()).filter(Boolean);
  let best = null;
  lines.forEach((line, i) => {
    if (NOT_A_TOTAL.test(line)) return;
    const strong = STRONG_LABELS.test(line);
    if (!strong && !WEAK_LABEL.test(line)) return;
    let cents = null;
    const labelMatch = (strong ? STRONG_LABELS : WEAK_LABEL).exec(line);
    cents = amountIn(line.slice(labelMatch.index + labelMatch[0].length));
    // "Total" on one line and "$23.40" on the next.
    if (cents === null && line.length <= 40 && lines[i + 1] && lines[i + 1].length <= 30) cents = amountIn(lines[i + 1]);
    if (cents === null) return;
    const rank = strong ? 2 : 1;
    if (!best || rank >= best.rank) best = { rank, cents };
  });
  return best ? best.cents : null;
}

// ── Date ────────────────────────────────────────────────────────────────────────────────

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const MIN_DATE = Date.UTC(2001, 0, 1);

// Unix seconds at 12:00 UTC of the calendar day, so the day is the same in every time zone.
const noon = (y, m, d) => {
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, m, d, 12);
  const back = new Date(ms);
  if (back.getUTCMonth() !== m) return null; // e.g. Feb 31
  return ms >= MIN_DATE ? Math.floor(ms / 1000) : null;
};

export function parseLooseDate(raw, nowMs = Date.now()) {
  const s = String(raw || "").trim();
  if (!s) return null;
  let r = null;
  let m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(s);
  if (m) r = noon(+m[1], +m[2] - 1, +m[3]);
  if (r === null && (m = /\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/.exec(s))) {
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    r = noon(y, +m[1] - 1, +m[2]); // US order: month first
  }
  if (r === null && (m = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/.exec(s))) {
    const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (mo !== undefined) r = noon(+m[3], mo, +m[2]);
  }
  if (r === null && (m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/.exec(s))) {
    const mo = MONTHS[m[2].slice(0, 4).toLowerCase()] ?? MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (mo !== undefined) r = noon(+m[3], mo, +m[1]);
  }
  if (r !== null && r * 1000 > nowMs + 2 * 86400000) return null; // a receipt cannot be from the future
  return r;
}

const DATE_LABEL =
  /(order date|date of purchase|purchase date|invoice date|date paid|paid on|ordered on|placed on|trip date|transaction date|payment date|date)\s*[:-]?\s*([^\n]{0,40})/i;

export function findDate(text, dateHeader, nowMs = Date.now()) {
  const m = DATE_LABEL.exec(String(text));
  if (m) {
    const d = parseLooseDate(m[2], nowMs);
    if (d !== null) return d;
  }
  const header = dateHeader ? Date.parse(dateHeader) : NaN;
  if (Number.isFinite(header)) {
    const h = new Date(header);
    return noon(h.getUTCFullYear(), h.getUTCMonth(), h.getUTCDate());
  }
  return null;
}

// ── Merchant ────────────────────────────────────────────────────────────────────────────

const GENERIC_WORDS =
  /\b(receipts?|orders?|billing|invoices?|no-?reply|do-?not-?reply|team|support|notifications?|payments?|customer service|customer care|store|stores|online|confirmation|updates?|accounts?|info|mail|service|services)\b/gi;
const COMPANY_SUFFIX = /[,\s]+(inc|llc|ltd|corp|co|gmbh)\.?$/i;
// Payment processors send the receipt for another business: the name is in the subject.
const PROCESSOR_DOMAINS = /(paypal|stripe|squareup|square|shopify|venmo|cash\.app|gumroad|toasttab|clover|bill\.com|intuit)\./i;
const SUBJECT_MERCHANT = /(?:receipt|payment|order|invoice|purchase)\s+(?:from|at|to|with)\s+(.+?)(?:\s+[#(–—-]|\s*[:!.]|\s+\d|$)/i;
const SECOND_LEVEL_TLDS = /^(co|com|org|net|ac|gov)$/i;

const titleCase = (s) =>
  s.split(/\s+/).filter(Boolean).map((w) => (/[A-Z]/.test(w.slice(1)) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(" ");

function cleanName(name) {
  const cleaned = String(name || "")
    .replace(/["<>]/g, " ")
    .replace(/\.(com|net|org|io|co)\b/gi, "")
    .replace(GENERIC_WORDS, " ")
    .replace(COMPANY_SUFFIX, "")
    .replace(/[|•·\-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length >= 2 && cleaned.length <= 40 ? cleaned : "";
}

function parseFrom(from) {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(String(from || ""));
  const address = (m ? m[2] : String(from || "")).trim().toLowerCase();
  const display = m ? m[1].trim() : "";
  const domain = address.includes("@") ? address.split("@").pop() : "";
  return { display: display.includes("@") ? "" : display, domain };
}

function nameFromDomain(domain) {
  const parts = String(domain || "").split(".").filter(Boolean);
  if (parts.length < 2) return "";
  let i = parts.length - 2;
  if (parts.length >= 3 && SECOND_LEVEL_TLDS.test(parts[parts.length - 2]) && parts[parts.length - 1].length === 2) i = parts.length - 3;
  const label = parts[i].replace(/-/g, " ");
  return /^(mail|email|e|info|noreply|bounce|send|news|notify)$/i.test(label) ? "" : titleCase(label);
}

// Words after "from / at / to" that are not a shop ("your order from us").
const NOT_A_SHOP = /^(us|you|your|me|we|our|them|it|this|the store|store|online)$/i;

// The shop's name. When the subject names it ("Your receipt from Test Coffee", "Order from Amazon")
// that wins, because the sender can be a person or a payment service; otherwise the sender's name,
// then its domain, then "Miscellaneous".
export function findMerchant(from, subject) {
  const { display, domain } = parseFrom(from);
  const s = SUBJECT_MERCHANT.exec(String(subject || ""));
  const fromSubject = s ? cleanName(s[1]) : "";
  if (fromSubject && !NOT_A_SHOP.test(fromSubject)) return titleCase(fromSubject);
  const fromDisplay = cleanName(display);
  if (fromDisplay) return titleCase(fromDisplay);
  const fromDomain = nameFromDomain(domain);
  if (fromDomain) return fromDomain;
  return MISCELLANEOUS;
}

// ── Payment method ──────────────────────────────────────────────────────────────────────

const BRANDS = [
  ["Visa", /visa/i],
  ["MasterCard", /master ?card/i],
  ["American Express", /american express|amex/i],
  ["Discover", /discover/i],
  ["Diners Club", /diners/i],
  ["PayPal", /paypal/i],
];
const PAYMENT_RE =
  /(visa|master ?card|american express|amex|discover|diners club|paypal|debit card|credit card|card)[^\n\d]{0,30}?(?:ending(?: in)?|last (?:4|four)(?: digits)?(?: of)?|[*•·●]+|x{2,}|#)\s*[:-]?\s*(\d{4})\b/i;

// { brand, last4 } from lines like "Visa ending in 4242" or "Paid with Mastercard •••• 1111".
// `brand` is the card brand as the app names it, or "" when the email only says "card".
export function findPayment(text) {
  const m = PAYMENT_RE.exec(String(text));
  if (!m) return null;
  const hit = BRANDS.find(([, re]) => re.test(m[1]));
  return { brand: hit ? hit[0] : "", last4: m[2] };
}

// ── Taxes ───────────────────────────────────────────────────────────────────────────────

const TAX_NAMES = {
  "sales tax": "Sales Tax",
  "state tax": "State Tax",
  "city tax": "City Tax",
  "total tax": "Tax",
  tax: "Tax",
  gst: "GST",
  hst: "HST",
  pst: "PST",
  qst: "QST",
  vat: "VAT",
};
const TAX_LINE = /^(sales tax|state tax|city tax|total tax|gst|hst|pst|qst|vat|tax)\b([^\n]*)$/i;

// [{ name, amountCents, rate }] from lines such as "Sales Tax (8.5%): $2.40" or "GST $1.00".
// `rate` (percent) is "" when the email does not say it.
export function findTaxes(text) {
  const out = [];
  const seen = new Set();
  String(text).split("\n").forEach((raw) => {
    const m = TAX_LINE.exec(raw.trim());
    if (!m) return;
    const name = TAX_NAMES[m[1].toLowerCase()];
    const cents = amountIn(m[2]);
    if (!name || cents === null || seen.has(name)) return;
    const rate = /(\d+(?:\.\d+)?)\s*%/.exec(m[2]);
    seen.add(name);
    out.push({ name, amountCents: cents, rate: rate ? rate[1] : "" });
  });
  return out;
}

export function findSubtotalCents(text) {
  const m = /^sub\s?-?total\b([^\n]*)$/im.exec(String(text));
  return m ? amountIn(m[1]) : null;
}

// ── Category ────────────────────────────────────────────────────────────────────────────
// A first guess at the expense category from the shop and the email. The app prefers the category
// the user already uses for that shop; this only decides when there is no history.
export const CATEGORY_GUESSES = [
  { name: "Transportation", pattern: /\b(uber|lyft|taxi|cab|rideshare|ride|parking|toll|transit|metro|train)\b/i },
  { name: "Travel", pattern: /\b(flight|airline|airfare|itinerary|boarding|hotel|airbnb|booking|reservation|car rental|delta|united airlines|southwest)\b/i },
  { name: "Fuel", pattern: /\b(fuel|gasoline|gas station|shell|chevron|exxon|mobil|bp)\b/i },
  { name: "Restaurants", pattern: /\b(restaurant|dining|doordash|grubhub|ubereats|uber eats|cafe|café|coffee|starbucks|pizza|takeout|bakery|diner)\b/i },
  { name: "Groceries", pattern: /\b(grocery|groceries|instacart|whole foods|kroger|safeway|trader joe)\b/i },
  { name: "Software", pattern: /\b(software|subscription|saas|adobe|microsoft|dropbox|zoom|github|slack|notion|license|licence|cloud)\b/i },
  { name: "Office Supplies", pattern: /\b(office|staples|stationery|supplies|printer|paper)\b/i },
  { name: "Utilities", pattern: /\b(electric|utility|utilities|water bill|internet|broadband|phone bill|wireless)\b/i },
  { name: "Medical", pattern: /\b(pharmacy|clinic|medical|dental|doctor|walgreens|cvs)\b/i },
  { name: "Shopping", pattern: /\b(amazon|walmart|target|ebay|etsy|order|shipped|shipment)\b/i },
];

export function guessCategory(merchant, subject, text) {
  const hay = `${merchant}\n${subject}\n${String(text).slice(0, 1500)}`;
  const hit = CATEGORY_GUESSES.find((g) => g.pattern.test(hay));
  return hit ? hit.name : "";
}

// ── Attachment ──────────────────────────────────────────────────────────────────────────

const ATTACHMENT_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const NOT_A_RECEIPT_FILE = /^(image\d{2,}|logo|signature|spacer|icon|pixel|banner|facebook|twitter|linkedin|instagram|outlook-|~wrd)/i;
const MIN_ATTACHMENT = 8 * 1024; // smaller files are logos and tracking pixels
const MAX_ATTACHMENT = 10 * 1024 * 1024;

const attachmentType = (a) => {
  const t = String(a.mimeType || "").toLowerCase();
  if (ATTACHMENT_TYPES.has(t)) return t;
  if (t === "application/octet-stream" && /\.pdf$/i.test(a.filename || "")) return "application/pdf";
  return "";
};

// The one attachment worth keeping with the receipt (a PDF first, else the largest image), or null.
// Logos, signatures and other inline pictures are skipped.
export function pickAttachment(attachments) {
  const ok = (attachments || [])
    .map((a) => ({ ...a, type: attachmentType(a) }))
    .filter((a) => a.type && !a.inline && a.attachmentId && a.size >= MIN_ATTACHMENT && a.size <= MAX_ATTACHMENT && !NOT_A_RECEIPT_FILE.test(a.filename || ""));
  if (!ok.length) return null;
  ok.sort((a, b) => (b.type === "application/pdf") - (a.type === "application/pdf") || b.size - a.size);
  const { filename, type, size, attachmentId } = ok[0];
  return { filename, mimeType: type, size, attachmentId };
}

// ── Logo ────────────────────────────────────────────────────────────────────────────────

const FREE_MAIL = /^(gmail|googlemail|yahoo|outlook|hotmail|live|msn|icloud|me|aol|proton|protonmail|mail|gmx|zoho|yandex)\./i;

// The shop's own website (uber.com), from the sender address, or "" when the sender is a free
// mail service or a payment processor (their domain says nothing about the shop).
export function brandDomain(from) {
  const { domain } = parseFrom(from);
  if (!domain || PROCESSOR_DOMAINS.test(`${domain}.`)) return "";
  const parts = domain.split(".").filter(Boolean);
  if (parts.length < 2) return "";
  const keep = parts.length >= 3 && SECOND_LEVEL_TLDS.test(parts[parts.length - 2]) && parts[parts.length - 1].length === 2 ? 3 : 2;
  const registrable = parts.slice(-keep).join(".");
  return FREE_MAIL.test(registrable) ? "" : registrable;
}

// ── Putting it together ─────────────────────────────────────────────────────────────────

const RECEIPT_WORDS =
  /(receipt|order (?:confirmation|summary|number|#)|invoice|payment (?:received|confirmation|successful)|your (?:order|ride|trip|purchase|payment)|thanks? (?:you )?for your (?:order|purchase|payment)|you paid|amount paid)/i;
const NOT_RECEIPT_SUBJECT = /(security alert|verification code|password|sign.?in|newsletter|webinar|statement is ready|refund|credit memo|cancell?ed|cancellation|reminder|payment due|past due|failed|declined)/i;

export const dayKey = (unixSeconds) => new Date(unixSeconds * 1000).toISOString().slice(0, 10);

export function normalizeMerchantKey(name) {
  return String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Same shop, same day, same amount: one receipt, even if it arrives in two emails.
export function receiptFingerprint(merchant, unixSeconds, cents) {
  return `${normalizeMerchantKey(merchant)}|${dayKey(unixSeconds)}|${cents}`;
}

// -> null when the email is not a receipt we can use, else
//    { merchant, totalCents, total, date (unix seconds), fingerprint }
export function parseReceiptEmail({ from, subject, dateHeader, text, attachments }, nowMs = Date.now()) {
  const body = String(text || "");
  if (NOT_RECEIPT_SUBJECT.test(String(subject || ""))) return null;
  if (!RECEIPT_WORDS.test(`${subject}\n${body.slice(0, 4000)}`)) return null;
  if (OTHER_CURRENCY_RE.test(body.slice(0, 6000)) && !/\$/.test(body.slice(0, 6000))) return null;
  const totalCents = findTotalCents(body);
  if (totalCents === null) return null;
  const date = findDate(body, dateHeader, nowMs);
  if (date === null) return null;
  const merchant = findMerchant(from, subject);
  const subtotalCents = findSubtotalCents(body);
  let taxes = findTaxes(body).filter((t) => t.amountCents < totalCents);
  // One tax line and a subtotal: the rate is the tax over the subtotal.
  if (taxes.length === 1 && !taxes[0].rate && subtotalCents) {
    taxes = [{ ...taxes[0], rate: String(Math.round((taxes[0].amountCents / subtotalCents) * 10000) / 100) }];
  }
  return {
    merchant,
    totalCents,
    total: (totalCents / 100).toFixed(2),
    date,
    fingerprint: receiptFingerprint(merchant, date, totalCents),
    domain: brandDomain(from),
    payment: findPayment(body),
    taxes,
    subtotalCents,
    category: guessCategory(merchant, subject, body),
    attachment: pickAttachment(attachments),
  };
}
