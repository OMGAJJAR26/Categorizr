// All fake data for the Statements Hub and Gmail Import screens.
// No API calls anywhere in these features: when the backend is ready, replace these
// exports with real requests.
//
// Line status: "matched" | "review" | "missing" | "no_receipt" | "refund"

export const mockAccounts = [
  {
    id: "visa-3777",
    name: "Visa *3777",
    brand: "VISA",
    color: "#1a1f71",
    lastStatement: "2026-09-30",
    period: { start: "2026-09-01", end: "2026-09-30" },
    openingBalance: 0,
    closingBalance: 1027.83,
    // Totals for earlier years. Only a couple of sample lines exist for them below.
    yearTotals: { 2025: { count: 142, matchedPercent: 100 } },
  },
  {
    id: "citi-9999",
    name: "Citi Savings *9999",
    brand: "CITI",
    color: "#0b6e6e",
    lastStatement: "2026-09-30",
    period: { start: "2026-09-01", end: "2026-09-30" },
    openingBalance: 2400,
    closingBalance: 2154.6,
  },
  {
    id: "mc-1234",
    name: "Mastercard *1234",
    brand: "MC",
    color: "#eb5f1a",
    lastStatement: "2026-08-31",
    period: { start: "2026-08-01", end: "2026-08-31" },
    openingBalance: 120,
    closingBalance: 386.45,
  },
  {
    id: "td-7888",
    name: "TD Debit *7888",
    brand: "DEBIT",
    color: "#7d7d7d",
    lastStatement: null,
    period: null,
    openingBalance: null,
    closingBalance: null,
  },
];

const line = (id, accountId, date, merchant, category, amount, status, extra = {}) => ({
  id,
  accountId,
  date,
  merchant,
  category,
  amount,
  status,
  ...extra,
});

export const mockTransactions = [
  // Visa *3777
  line("v1", "visa-3777", "2026-09-21", "Walmart", "Retail", 499.95, "matched"),
  line("v2", "visa-3777", "2026-09-26", "McDonald's", "Restaurant", 9.78, "review", {
    description: "MCDONALD'S #4512 OAKVILLE ON",
    suggestedReceipt: {
      merchant: "McDonald's",
      date: "2026-09-25",
      total: 9.78,
      paymentMethod: "",
    },
    matchReason: "same amount, 1 day apart, payment method blank on the receipt.",
  }),
  line("v3", "visa-3777", "2026-09-27", "Home Depot", "Home Improvement", 250, "missing"),
  line("v4", "visa-3777", "2026-09-30", "Lowe's", "Home Improvement", 55.98, "missing"),
  line("v5", "visa-3777", "2026-09-30", "Monthly fee", "Bank fee", 12, "no_receipt"),
  line("v6", "visa-3777", "2026-09-30", "Refund, Best Buy", "", -200, "refund"),
  line("v7", "visa-3777", "2025-12-18", "Staples", "Office Supplies", 84.2, "matched"),
  line("v8", "visa-3777", "2025-11-04", "Shell", "Fuel", 61.35, "matched"),

  // Citi Savings *9999
  line("c1", "citi-9999", "2026-09-08", "Costco", "Groceries", 182.4, "matched"),
  line("c2", "citi-9999", "2026-09-14", "Uber", "Business Travel", 23.4, "review", {
    description: "UBER *TRIP HELP.UBER.COM",
    suggestedReceipt: { merchant: "Uber", date: "2026-09-14", total: 23.4, paymentMethod: "" },
    matchReason: "same amount, same day, payment method blank on the receipt.",
  }),
  line("c3", "citi-9999", "2026-09-22", "Adobe", "Software", 39.6, "missing"),

  // Mastercard *1234
  line("m1", "mc-1234", "2026-08-06", "Home Depot", "Home Improvement", 142.1, "matched"),
  line("m2", "mc-1234", "2026-08-19", "Amazon", "Office Supplies", 124.35, "matched"),
];

export const mockExpenseCategories = [
  "Home Improvement",
  "Office Supplies",
  "Restaurant",
  "Business Travel",
  "Software",
  "General Retail",
  "Fuel",
  "Groceries",
];

export const mockGmailScan = {
  email: "sample.user@gmail.com",
  months: 3,
  found: 12,
  duplicatesSkipped: 2,
};
