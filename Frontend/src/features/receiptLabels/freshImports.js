// Decides which Auto-Imported receipts slide into the receipts list after a Gmail scan.
//
// When a scan starts, the Email Import page remembers which receipts were already in the list.
// After the scan, any Auto-Imported receipt that was not there is "fresh": the first time the
// list shows it, the row slides in like the design (see `.receipt-slide-in` in styles.css).
// It is kept in memory only, so a page reload never replays it, and it plays once per receipt.

// The design adds one new receipt about every 0.9 seconds.
export const SLIDE_STEP_MS = 900;
// A long list of new receipts must not take minutes to appear: later ones share the last delay.
export const SLIDE_MAX_STEPS = 4;
// A scan older than this is no longer "just now".
export const FRESH_WINDOW_MS = 30 * 60 * 1000;

let baseline = null; // { ids: Set<string>, at: number }
const order = new Map(); // receipt id -> position among the fresh receipts
const played = new Set(); // receipt ids whose animation has finished

/** Call when a scan starts, with the receipts the list shows right now. */
export const rememberReceiptsBeforeImport = (receipts, now = Date.now()) => {
  // Without a loaded list there is nothing to compare with, so nothing is animated.
  if (!Array.isArray(receipts) || receipts.length === 0) return;
  baseline = { ids: new Set(receipts.map((r) => String(r.id))), at: now };
  order.clear();
  played.clear();
};

/**
 * Props to spread on a receipt row: empty unless this receipt is a fresh Auto-Imported one.
 * `isAutoImported` already includes the feature flag.
 */
export const slideInProps = (receipt, isAutoImported, now = Date.now()) => {
  if (!isAutoImported || !baseline || now - baseline.at > FRESH_WINDOW_MS) return {};
  const id = String(receipt.id);
  if (baseline.ids.has(id) || played.has(id)) return {};
  if (!order.has(id)) order.set(id, order.size);
  const step = Math.min(order.get(id), SLIDE_MAX_STEPS);
  return {
    className: "receipt-slide-in",
    style: { animationDelay: `${step * SLIDE_STEP_MS}ms` },
    onAnimationEnd: (event) => {
      // Ignore animations that end on a child element of the row.
      if (event && event.target !== event.currentTarget) return;
      played.add(id);
      // Drop the class right away, so the row cannot slide in again if the list is hidden and
      // shown again (a CSS animation restarts when its element comes back on screen).
      if (event && event.currentTarget) {
        event.currentTarget.classList.remove("receipt-slide-in");
        event.currentTarget.style.animationDelay = "";
      }
    },
  };
};

/** For tests: forget everything. */
export const resetFreshImports = () => {
  baseline = null;
  order.clear();
  played.clear();
};
