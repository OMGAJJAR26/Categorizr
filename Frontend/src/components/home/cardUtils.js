// Small helpers shared by the summary cards.

// "+25.0%" or "-25.0%", rounded to one decimal, or null when there is nothing to compare with.
// Past 1,000% the decimal adds nothing, and thousands separators keep it readable.
export const yoyText = (yoy) => {
  if (yoy === null) return null;
  const digits = Math.abs(yoy) >= 1000 ? 0 : 1;
  const shown = Math.abs(yoy).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (Number(yoy.toFixed(1)) === 0) return `${shown}%`;
  return `${yoy > 0 ? "+" : "-"}${shown}%`;
};
