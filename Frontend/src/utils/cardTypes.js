// The "bank account" payment types added next to the card brands: Checking Account,
// Savings Account and Line of Credit.
//
// `code` is the card_type number saved on a payment method (0 to 8 are the card brands, see
// CARD_TYPE_INT_TO_BRAND in paymentMethodUtils.js). THE CODES BELOW MUST MATCH THE BACKEND AND
// THE MOBILE APPS: if the apps number these types differently, change them here and nowhere else.
export const BANK_ACCOUNT_TYPES = [
  { code: 9, name: "Checking Account", logo: "/payment-logos/CheckingAccount.svg", pattern: /\bchecking\b/i },
  { code: 10, name: "Savings Account", logo: "/payment-logos/SavingsAccount.svg", pattern: /\bsavings?\b/i },
  { code: 11, name: "Line of Credit", logo: "/payment-logos/LineOfCredit.svg", pattern: /line\s+of\s+credit/i },
];

// "Checking Account *1234", "My savings" ... -> "Checking Account" / "Savings Account" / "".
export function bankAccountTypeFromText(text) {
  const t = String(text || "");
  return BANK_ACCOUNT_TYPES.find((b) => b.pattern.test(t))?.name || "";
}

export const bankAccountLogo = (name) => BANK_ACCOUNT_TYPES.find((b) => b.name === name)?.logo || "";

export function bankAccountCode(name) {
  const hit = BANK_ACCOUNT_TYPES.find((b) => b.name === name);
  return hit ? hit.code : null;
}

// The order the types are offered in (same as the mobile apps): American Express, Mastercard,
// Visa, Debit Card, Checking Account, Savings Account, Line of Credit, Discover, then the rest.
export const PAYMENT_TYPE_ORDER = [
  "American Express",
  "MasterCard",
  "Visa",
  "Debit Card",
  "Checking Account",
  "Savings Account",
  "Line of Credit",
  "Discover",
  "Diners Club",
  "PayPal",
  "Other",
];

// Sort a list of { name, ... } into PAYMENT_TYPE_ORDER (names not in it go last, in their old order).
export function sortPaymentTypes(list) {
  const rank = (name) => {
    const i = PAYMENT_TYPE_ORDER.indexOf(name);
    return i === -1 ? PAYMENT_TYPE_ORDER.length : i;
  };
  return [...list].sort((a, b) => rank(a.name) - rank(b.name));
}
