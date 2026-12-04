import { motion as Motion } from "framer-motion";
import { PERIOD_NAMES } from "../../utils/periodStats";

// The small bar chart at the bottom of every summary card. One column per month / quarter /
// year, the selected one in the card's colour. When year-over-year is on, a dashed outline
// behind each bar shows the same period one year earlier.
const BAR_AREA = 78; // px

const TrendChart = ({ columns, kind, accent, showBefore, formatCurrency }) => {
  const max = Math.max(1, ...columns.map((c) => Math.max(c.total, showBefore ? c.before : 0)));
  const px = (v) => (v > 0 ? Math.max(4, Math.round((v / max) * BAR_AREA)) : 2);
  const many = columns.length > 3;

  return (
    <div aria-hidden="true" className="mt-4">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
        <span>By {PERIOD_NAMES[kind].toLowerCase()}</span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[3px]" style={{ backgroundColor: accent }} />
            {PERIOD_NAMES[kind]}
          </span>
          {showBefore && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] border border-dashed border-slate-400" />
              Year before
            </span>
          )}
        </span>
      </div>

      <div className="mt-2 flex items-end gap-2 border-b border-slate-300/80" style={{ height: BAR_AREA + 2 }}>
        {columns.map((c) => (
          <div
            key={c.offset}
            className="flex-1 min-w-0 h-full flex items-end justify-center"
            title={`${c.label}: ${formatCurrency(c.total)}${showBefore ? ` (year before ${formatCurrency(c.before)})` : ""}`}
          >
            <div className="flex items-end gap-1 h-full">
              {showBefore && (
                <span
                  className={`rounded-t-md border border-dashed border-slate-400 ${many ? "w-3.5" : "w-6"} ${c.before > 0 ? "" : "opacity-0"}`}
                  style={{ height: px(c.before) }}
                />
              )}
              <Motion.span
                className={`rounded-t-md ${many ? "w-5" : "w-8"}`}
                style={{ backgroundColor: c.selected ? accent : "#b3bfd1" }}
                initial={{ height: 2 }}
                animate={{ height: px(c.total) }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-1 flex gap-2">
        {columns.map((c) => (
          <span
            key={c.offset}
            className={`flex-1 min-w-0 text-center text-[11px] truncate tabular-nums ${
              c.selected ? "font-bold text-slate-800" : "text-slate-500"
            }`}
          >
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export default TrendChart;
