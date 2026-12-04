import { useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  defaultEntityIndex,
  earliestOffset,
  entityPeriodSummary,
  periodRange,
  periodSubtitle,
  shortPeriodLabel,
  trendSeries,
} from "../../utils/periodStats";
import { classifySwipe } from "../../utils/swipeGesture";
import { trackEvent } from "../../utils/analytics";

// State and gestures shared by every summary card (merchant, payment method, expense
// category, tax type):
//
//   swipe left / right  -> next / previous item (A to Z, wrapping round)
//   swipe down          -> one month / quarter / year back (never past the oldest receipt)
//   swipe up            -> one month / quarter / year forward again (never past the current one)
//
// The same moves are on the arrow keys, and each card also shows buttons for them, because
// a mouse or a screen reader cannot swipe.

// How new content slides in: sideways for a new item, vertically for a new period.
export const slideVariants = {
  enter: ({ x, y, still }) => ({ opacity: 0, x: still ? 0 : x * 28, y: still ? 0 : y * 14 }),
  center: { opacity: 1, x: 0, y: 0 },
};

export const receiptsLabel = (n) => `${n} ${n === 1 ? "receipt" : "receipts"}`;

// Whether a card shows its year-over-year part is remembered per card. It starts ON; the
// "v2" in the key makes every user start from ON again after this default changed.
const yoyKey = (cardId) => `home_card_yoy_v2_${cardId}`;
const readYoy = (cardId) => {
  if (!cardId) return true;
  try {
    return localStorage.getItem(yoyKey(cardId)) !== "0";
  } catch {
    return true;
  }
};

export function useSummaryCard({ receipts, dimension, entities, noun, formatCurrency, cardId }) {
  const reduceMotion = useReducedMotion();
  const [selectedKey, setSelectedKey] = useState(null);
  const [kind, setKind] = useState("M");
  const [offset, setOffset] = useState(0);
  const [dir, setDir] = useState({ x: 0, y: 0 });
  const [showYoy, setShowYoy] = useState(() => readYoy(cardId));
  const drag = useRef(null);

  const toggleYoy = () => {
    trackEvent("card_yoy_toggled", { card: cardId || noun, on: !showYoy });
    setShowYoy((on) => {
      if (cardId) {
        try {
          localStorage.setItem(yoyKey(cardId), on ? "0" : "1");
        } catch {
          /* storage unavailable: still toggles for this visit */
        }
      }
      return !on;
    });
  };

  // The user may go back as far as the oldest receipt on the card (in the current unit) and
  // no further; periods in between with no spend simply show $0.00.
  const oldest = useMemo(() => earliestOffset(receipts, kind), [receipts, kind]);
  const at = Math.max(offset, oldest); // `offset` may be stale after the receipts changed
  const canGoBack = at - 1 >= oldest;
  const canGoForward = at < 0;

  const count = entities.length;
  // Until the user swipes, open on the first item (A to Z) that has a receipt this month.
  const startIndex = useMemo(
    () => defaultEntityIndex(receipts, dimension, entities),
    [receipts, dimension, entities],
  );
  const found = entities.findIndex((e) => e.key === selectedKey);
  const index = found === -1 ? startIndex : found;
  const entity = entities[index];

  const goEntity = (step) => {
    if (count < 2) return;
    setDir({ x: step, y: 0 });
    setSelectedKey(entities[(index + step + count) % count].key);
  };
  const goPeriod = (wanted) => {
    const nextOffset = Math.min(0, Math.max(wanted, oldest));
    if (nextOffset === at) return;
    setDir({ x: 0, y: nextOffset < at ? -1 : 1 });
    setOffset(nextOffset);
  };
  const chooseKind = (nextKind) => {
    if (nextKind === kind) return;
    trackEvent("card_period_changed", { card: cardId || noun, period: nextKind });
    setDir({ x: 0, y: 0 });
    setKind(nextKind);
    setOffset(0); // a new unit starts from "now"
  };

  const run = (direction) => {
    if (direction === "left") goEntity(1);
    else if (direction === "right") goEntity(-1);
    else if (direction === "down") goPeriod(at - 1);
    else if (direction === "up") goPeriod(at + 1);
  };

  const rootProps = {
    role: "group",
    "aria-roledescription": "carousel",
    "aria-label": `${noun} totals`,
    tabIndex: 0,
    style: { touchAction: "none" }, // vertical swipes belong to the card, not the page scroll
    onPointerDown: (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.target.closest("[data-no-swipe]")) return;
      drag.current = { x: e.clientX, y: e.clientY };
      try {
        // Keep receiving the drag if the pointer leaves the card (mouse drags).
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* not capturable (e.g. a synthetic event); the drag still works inside the card */
      }
    },
    onPointerUp: (e) => {
      const start = drag.current;
      drag.current = null;
      if (!start) return;
      // The card was lifted by a press-and-hold to be rearranged: that drag is not a swipe.
      if (e.currentTarget.closest('[data-reordering="true"]')) return;
      run(classifySwipe(e.clientX - start.x, e.clientY - start.y));
    },
    onPointerCancel: () => {
      drag.current = null;
    },
    onKeyDown: (e) => {
      if (e.target.closest("[data-no-swipe]") && e.target !== e.currentTarget) return;
      const map = { ArrowLeft: "left", ArrowRight: "right", ArrowDown: "down", ArrowUp: "up" };
      if (!map[e.key]) return;
      e.preventDefault();
      run(map[e.key]);
    },
  };

  const summary = entity ? entityPeriodSummary(receipts, dimension, entity.key, kind, at) : null;

  // Props for a block that should slide in whenever its `key` changes.
  const custom = { ...dir, still: !!reduceMotion };
  // `key` is not part of the result (React wants keys passed directly, not spread):
  // give the same value as `key=` on the element.
  const slideProps = () => ({
    custom,
    variants: slideVariants,
    initial: dir.x || dir.y ? "enter" : false,
    animate: "center",
    transition: { duration: 0.16, ease: "easeOut" },
  });

  const range = periodRange(kind, at);
  const trend = useMemo(
    () => (entity ? trendSeries(receipts, dimension, entity.key, kind, at) : []),
    [receipts, dimension, entity, kind, at],
  );

  let spoken = "";
  if (entity && summary) {
    const { current, prior, yoy } = summary;
    spoken =
      `${entity.name}, ${current.label}: ${formatCurrency(current.total)}. ` +
      `${prior.label}: ${formatCurrency(prior.total)}. ` +
      (yoy === null
        ? "No prior-year comparison."
        : `${yoy >= 0 ? "Up" : "Down"} ${Math.abs(yoy).toFixed(1)} percent year over year.`);
  }

  return {
    entity,
    index,
    count,
    kind,
    offset: at,
    canGoBack,
    canGoForward,
    backLabel: canGoBack ? shortPeriodLabel(kind, at - 1) : "",
    trend,
    subtitle: periodSubtitle(range),
    showYoy,
    toggleYoy,
    summary,
    spoken,
    rootProps,
    slideProps,
    goEntity,
    goPeriod,
    chooseKind,
  };
}
