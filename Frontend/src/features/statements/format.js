// "2026-09-30" -> "Sep 30, 2026". Built from the parts so the time zone can't
// shift the day.
export const formatStatementDate = (iso) => {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

// Short form without the year, e.g. "Sep 21".
export const formatDayMonth = (iso) => formatStatementDate(iso).replace(/, \d{4}$/, "");
