import { motion as Motion } from "framer-motion";
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { PERIOD_KINDS, PERIOD_NAMES } from "../../utils/periodStats";
import { receiptsLabel, useSummaryCard } from "./useSummaryCard";
import { yoyText } from "./cardUtils";
import TrendChart from "./TrendChart";

// The one layout every home summary card uses (Merchant, Expense Type, Payment Method,
// Expense Category, Tax Type).
//
// Kept the same on every card: the size and corner radius, where the header sits, the size
// and place of the big number, the year-over-year pill, the trend chart and the footer.
// What each card chooses (props):
//   theme     surface colour, accent colour and an optional coloured band behind the header
//   controls  how the M / Q / Y / YoY switch looks: "rail" (vertical, on the right),
//             "tabs" (underlined words) or "segmented" (a filled pill)
//   badge     a small box at the top right of the header (the payment card's network logo)
//   identity  the card's picture (logo, icon, card chip) and optionally a custom title
//
// The YoY switch only hides things: the number keeps its size and the blocks below keep their
// space, so the card never resizes or jumps when YoY is turned on or off.

const NAVY = "#14203f";

const DEFAULT_THEME = { accent: NAVY, surface: "#ffffff", band: null, yoyOn: "#86e6b4" };

const pillTone = (yoy) => {
  if (yoy === null || Number(yoy.toFixed(1)) === 0) return { pill: "bg-slate-100 text-slate-700", text: "text-slate-600" };
  return yoy > 0
    ? { pill: "bg-[#d9f6e5] text-[#12703f]", text: "text-[#12703f]" }
    : { pill: "bg-[#fde2e4] text-[#b4232f]", text: "text-[#b4232f]" };
};

const footerBtn =
  "m-0 p-0 w-9 h-9 inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition";
const ring = "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

// The vertical M / Q / Y / YoY rail.
const Rail = ({ kind, onKind, showYoy, onYoy, theme }) => (
  <div
    data-no-swipe
    className="self-start mt-1 w-[60px] rounded-[22px] border-2 p-1 flex flex-col items-stretch gap-1"
    style={{ borderColor: theme.accent }}
  >
    <div role="group" aria-label="Period" className="flex flex-col gap-1">
      {PERIOD_KINDS.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={kind === k}
          aria-label={PERIOD_NAMES[k]}
          title={PERIOD_NAMES[k]}
          onClick={() => onKind(k)}
          className={`m-0 p-0 h-10 w-full rounded-xl text-[15px] font-bold transition ${ring} ${kind === k ? "text-white" : "hover:bg-slate-100"}`}
          style={kind === k ? { backgroundColor: theme.accent } : { color: theme.accent }}
        >
          {k}
        </button>
      ))}
    </div>
    <div className="h-px w-7 self-center bg-slate-300" aria-hidden="true" />
    <button
      type="button"
      aria-pressed={showYoy}
      title="Show year over year"
      onClick={onYoy}
      className={`m-0 p-0 h-10 w-full rounded-xl text-[13px] font-bold transition ${ring} ${
        showYoy ? "text-[#0b3b24]" : "border border-dashed border-slate-400 text-slate-600 hover:bg-slate-50"
      }`}
      style={showYoy ? { backgroundColor: theme.yoyOn } : undefined}
    >
      YoY
    </button>
  </div>
);

// "Month  Quarter  Year" (tabs or a filled pill) with the YoY switch at the right.
const PeriodRow = ({ variant, kind, onKind, showYoy, onYoy, theme }) => (
  <div data-no-swipe className="mt-3 flex items-center justify-between gap-3">
    <div
      role="group"
      aria-label="Period"
      className={variant === "segmented" ? "inline-flex rounded-full p-1 bg-slate-900/[0.06]" : "inline-flex gap-4 border-b border-slate-300/80"}
    >
      {PERIOD_KINDS.map((k) => {
        const on = kind === k;
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            onClick={() => onKind(k)}
            className={
              variant === "segmented"
                ? `m-0 px-2.5 h-8 rounded-full text-[13px] font-semibold transition ${ring} ${on ? "text-white shadow" : "text-slate-600 hover:text-slate-900"}`
                : `m-0 px-0.5 pb-1.5 -mb-px text-sm font-semibold border-b-2 transition ${ring} ${on ? "" : "border-transparent text-slate-500 hover:text-slate-800"}`
            }
            style={
              variant === "segmented"
                ? on ? { backgroundColor: theme.accent } : undefined
                : on ? { color: theme.accent, borderColor: theme.accent } : undefined
            }
          >
            {PERIOD_NAMES[k]}
          </button>
        );
      })}
    </div>
    <button
      type="button"
      aria-pressed={showYoy}
      title="Show year over year"
      onClick={onYoy}
      className={`m-0 px-3.5 h-9 rounded-full text-sm font-bold transition ${ring} ${
        showYoy ? "text-[#0b3b24]" : "border border-dashed border-slate-400 text-slate-600 hover:bg-white/60"
      }`}
      style={showYoy ? { backgroundColor: theme.yoyOn } : undefined}
    >
      YoY
    </button>
  </div>
);

// `label` is the small caps title ("Merchant"); `renderIdentity(entity)` draws the logo / icon.
const SummaryCardV2 = ({
  receipts,
  entities,
  dimension,
  label,
  cardId,
  renderIdentity,
  renderTitle,
  renderBadge,
  shortLabel,
  controls = "rail",
  theme: themeProp,
  formatCurrency,
}) => {
  const card = useSummaryCard({ receipts, dimension, entities, noun: label, formatCurrency, cardId });
  const { entity, summary, kind, offset, showYoy } = card;
  if (!entity) return null;
  const theme = { ...DEFAULT_THEME, ...(typeof themeProp === "function" ? themeProp(card) : themeProp) };
  const { current, prior, yoy } = summary;
  const tone = pillTone(yoy);
  const diff = current.total - prior.total;
  const diffText = `${diff >= 0 ? "+" : "-"}${formatCurrency(Math.abs(diff))}`;
  const hasYoy = yoy !== null;
  const hidden = showYoy ? "" : "invisible";
  const band = theme.band;
  const unit = shortLabel || label.split(" ").pop(); // short name for the footer: "Method", "Category" ...
  const titleColor = band ? band.fg : NAVY;

  const switches = { kind, onKind: card.chooseKind, showYoy, onYoy: card.toggleYoy, theme };

  const left = (
    <div className="min-w-0 flex flex-col">
      <div className="overflow-hidden">
        <Motion.div key={`${entity.key}|${kind}|${offset}`} {...card.slideProps()}>
          <p className="text-sm text-slate-500">
            {current.label} ({receiptsLabel(current.count)})
          </p>
          <p
            className="mt-1 text-[42px] leading-none font-extrabold tabular-nums truncate"
            style={{ color: NAVY }}
            title={formatCurrency(current.total)}
          >
            {formatCurrency(current.total)}
          </p>

          <div className={`mt-3 min-h-[32px] flex flex-wrap items-center gap-x-3 gap-y-1 ${hidden}`} aria-hidden={!showYoy}>
            {hasYoy ? (
              <>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 h-8 text-sm font-bold ${tone.pill}`}>
                  {yoy >= 0 ? <ArrowUp size={14} strokeWidth={3} /> : <ArrowDown size={14} strokeWidth={3} />}
                  {yoyText(yoy)} YoY
                </span>
                <span className={`text-sm font-bold tabular-nums ${tone.text}`}>{diffText}</span>
              </>
            ) : (
              <span className="text-sm font-medium text-slate-400">No prior-year data</span>
            )}
          </div>

          <div className={`mt-3 pt-3 border-t border-slate-300/70 flex items-start justify-between gap-3 ${hidden}`} aria-hidden={!showYoy}>
            <div className="min-w-0">
              <p className="text-sm text-slate-500">{prior.label}</p>
              <p className="text-xs text-slate-400">Prior period · {receiptsLabel(prior.count)}</p>
            </div>
            <p className="text-xl font-semibold tabular-nums" style={{ color: NAVY }}>
              {formatCurrency(prior.total)}
            </p>
          </div>
        </Motion.div>
      </div>
    </div>
  );

  return (
    <div
      {...card.rootProps}
      className="relative w-full h-full min-h-[500px] flex flex-col select-none overflow-hidden rounded-[22px] border border-slate-200 shadow-[0_8px_30px_rgba(20,32,63,0.08)] cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      style={{ ...card.rootProps.style, backgroundColor: theme.surface }}
    >
      <p className="sr-only" aria-live="polite">{card.spoken}</p>

      {/* Header: the label, the badge and the item. A band colours the area behind it. */}
      <div className="px-5 pt-4 pb-3" style={band ? { backgroundColor: band.bg, color: band.fg } : undefined}>
        <div className="flex items-center justify-between gap-3 min-h-[28px]">
          <p
            className="text-[13px] font-semibold uppercase tracking-[0.12em]"
            style={band ? { color: band.fg, opacity: 0.8 } : { color: "#94a3b8" }}
          >
            {label}
          </p>
          {renderBadge && <div className="shrink-0">{renderBadge(entity)}</div>}
        </div>
        <div className="mt-2 overflow-hidden">
          <Motion.div key={entity.key} {...card.slideProps()} className="flex items-center gap-3 min-w-0">
            {renderIdentity(entity)}
            <div className="min-w-0">
              <p className="text-xl font-bold leading-tight truncate" style={{ color: titleColor }} title={entity.name}>
                {renderTitle ? renderTitle(entity) : entity.name}
              </p>
              <p className="text-sm truncate" style={band ? { color: band.fg, opacity: 0.75 } : { color: "#64748b" }}>
                {card.subtitle}
              </p>
            </div>
          </Motion.div>
        </div>
      </div>

      <div className="px-5 flex-1 flex flex-col">
        {controls !== "rail" && <PeriodRow variant={controls} {...switches} />}

        {controls === "rail" ? (
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4">
            {left}
            <Rail {...switches} />
          </div>
        ) : (
          <div className="mt-3">{left}</div>
        )}

        <div className="overflow-hidden">
          <Motion.div key={`chart|${entity.key}|${kind}|${offset}`} {...card.slideProps()}>
            <TrendChart
              columns={card.trend}
              kind={kind}
              accent={theme.accent}
              showBefore={showYoy}
              formatCurrency={formatCurrency}
            />
          </Motion.div>
        </div>
      </div>

      <div data-no-swipe className="mx-5 mt-3 mb-3 pt-2 border-t border-slate-300/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-0.5">
          <button type="button" className={footerBtn} onClick={() => card.goEntity(-1)} disabled={card.count < 2} aria-label={`Previous ${label.toLowerCase()}`} title={`Previous ${label.toLowerCase()}`}>
            <ChevronLeft size={18} />
          </button>
          <div className="min-w-[4.5rem] text-center leading-tight">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{unit}</p>
            <p className="text-sm font-bold tabular-nums" style={{ color: NAVY }}>
              {card.index + 1} of {card.count}
            </p>
          </div>
          <button type="button" className={footerBtn} onClick={() => card.goEntity(1)} disabled={card.count < 2} aria-label={`Next ${label.toLowerCase()}`} title={`Next ${label.toLowerCase()}`}>
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => card.goPeriod(offset - 1)}
            disabled={!card.canGoBack}
            aria-label={card.canGoBack ? `Go back to ${card.backLabel}` : "No earlier data"}
            title={card.canGoBack ? `Go back to ${card.backLabel}` : "No earlier data"}
            className={`m-0 p-0 h-10 px-3 inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white/70 text-sm font-bold disabled:opacity-35 hover:bg-white transition ${ring}`}
            style={{ color: NAVY }}
          >
            <ChevronDown size={16} />
            {card.backLabel}
          </button>
          <button
            type="button"
            onClick={() => card.goPeriod(offset + 1)}
            disabled={!card.canGoForward}
            aria-label={card.canGoForward ? `Forward one ${PERIOD_NAMES[kind].toLowerCase()}` : "Already at the current period"}
            title={card.canGoForward ? `Forward one ${PERIOD_NAMES[kind].toLowerCase()}` : "Already at the current period"}
            className={`m-0 p-0 w-10 h-10 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 disabled:opacity-35 transition ${ring}`}
          >
            <ChevronUp size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default SummaryCardV2;
