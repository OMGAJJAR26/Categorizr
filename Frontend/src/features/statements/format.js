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

// "Sep 1-30", or "Aug 15-Sep 14" when the period crosses into another month.
export const formatPeriod = ({ start, end }) => {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${formatDayMonth(start)}-${sameMonth ? Number(end.slice(8)) : formatDayMonth(end)}`;
};
