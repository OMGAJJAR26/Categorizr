// Decides how an imported receipt fits what the user already has: reuse an existing merchant, category
// or tax type when there is one, and say so when something new has to be added. Pure functions,
// tested in gmailResolve.test.js. The app does the adding (see addGmailDraft in DataContext).

import { CATEGORY_GUESSES } from "./gmailParser.js";

const lower = (s) => String(s ?? "").trim().toLowerCase();

// "The Home Depot, Inc." and "home-depot" are the same shop.
export const looseMerchantKey = (name) =>
  String(name ?? "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/\.(com|net|org)\b/g, "")
    .replace(/\b(the|inc|llc|ltd|corp|co)\b/g, " ")
    .replace(/[^a-z0-9]/g, "");

// merchants: [{ name, logo }]. -> the user's own record of that shop, or null.
export function findExistingMerchant(name, merchants) {
  const key = looseMerchantKey(name);
  if (!key) return null;
  return (merchants || []).find((m) => looseMerchantKey(m?.name) === key) || null;
}

// A small site icon for a shop the user has no logo for (the real logo wins when there is one).
export const faviconUrl = (domain) => (domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : "");

// The expense category for a receipt:
//   1. what the user already uses for that shop (most often), when that category still exists;
//   2. an existing category that fits the first guess ("Business travel" for a flight);
//   3. otherwise the guess itself, flagged `isNew` so the app adds it.
// categories: names. receipts: the user's receipts. guess: name from the parser, or "".
export function pickCategory({ merchant, categories, receipts, guess }) {
  const names = (categories || []).map((c) => String(c || "").trim()).filter(Boolean);
  const byLower = new Map(names.map((n) => [lower(n), n]));
  const key = looseMerchantKey(merchant);

  if (key) {
    const counts = new Map();
    (receipts || []).forEach((r) => {
      const type = String(r?.expense_type ?? "").trim();
      if (type && looseMerchantKey(r?.storeName ?? r?.store_name) === key && byLower.has(lower(type))) {
        counts.set(lower(type), (counts.get(lower(type)) || 0) + 1);
      }
    });
    let best = null;
    counts.forEach((n, type) => {
      if (!best || n > best.n) best = { type, n };
    });
    if (best) return { name: byLower.get(best.type), isNew: false };
  }

  if (!guess) return { name: "", isNew: false };
  const exact = byLower.get(lower(guess));
  if (exact) return { name: exact, isNew: false };
  const entry = CATEGORY_GUESSES.find((g) => g.name === guess);
  const stem = lower(guess).replace(/s$/, "");
  const similar = names.find((n) => lower(n).includes(stem)) || (entry && names.find((n) => entry.pattern.test(n)));
  if (similar) return { name: similar, isNew: false };
  return { name: guess, isNew: true };
}

// The user's tax type with this name, or null (matched ignoring case).
export const findTaxDefinition = (name, definitions) => (definitions || []).find((t) => lower(t?.tax_name) === lower(name)) || null;
