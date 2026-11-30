// Dashboard pane arrangement (order + widths), ported from BAM_UI's
// src/lib/paneLayout.ts: drag a pane header to swap panes, drag the divider
// between two panes to resize them, double-click a divider to reset. The
// layout is stored in this browser (localStorage), like BAM_UI.

export const PANE_IDS = ["station", "inspection", "output"] as const;
export type PaneId = (typeof PANE_IDS)[number];
export type PaneOrder = [PaneId, PaneId, PaneId];
export const DEFAULT_PANE_ORDER: PaneOrder = ["station", "inspection", "output"];

export function paneOrder(value: unknown): PaneOrder {
  return Array.isArray(value) &&
    value.length === 3 &&
    new Set(value).size === 3 &&
    value.every((p) => (PANE_IDS as readonly string[]).includes(p))
    ? ([...value] as PaneOrder)
    : [...DEFAULT_PANE_ORDER];
}

export function swapPanes(order: PaneOrder, source: PaneId, target: PaneId): PaneOrder {
  const next = [...order] as PaneOrder;
  const a = next.indexOf(source);
  const b = next.indexOf(target);
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export const PANE_ORDER_KEY = "aoi-pane-order-v1";

/* Column widths: station and output are stored; the inspection pane is always
 * the remainder, so it compensates for every adjustment. Percentages are of
 * the shell's content width (between the gaps), as whole numbers. */
export interface PaneWidths {
  station: number;
  output: number;
}
export const DEFAULT_PANE_WIDTHS: PaneWidths = { station: 20, output: 26 };
/** No pane ever goes below this share, so a drag can never lose a pane. */
export const MIN_PANE_PCT = 14;
export const PANE_WIDTHS_KEY = "aoi-pane-widths-v1";

export const panePct = (w: PaneWidths, p: PaneId): number =>
  p === "station" ? w.station : p === "output" ? w.output : 100 - w.station - w.output;

export function clampWidths(w: PaneWidths): PaneWidths {
  let station = Math.round(w.station);
  let output = Math.round(w.output);
  station = Math.min(Math.max(station, MIN_PANE_PCT), 100 - 2 * MIN_PANE_PCT);
  output = Math.min(Math.max(output, MIN_PANE_PCT), 100 - MIN_PANE_PCT - station);
  return { station, output };
}

export function paneWidths(value: unknown): PaneWidths {
  const w = value as Partial<Record<keyof PaneWidths, unknown>> | null;
  return typeof w?.station === "number" && typeof w?.output === "number"
    ? clampWidths({ station: w.station, output: w.output })
    : { ...DEFAULT_PANE_WIDTHS };
}

/** Dragging the divider between two adjacent panes by `delta` percentage
 *  points (positive grows the left pane). The inspection pane is the
 *  remainder, so it compensates for every adjustment. */
export function dragWidths(w: PaneWidths, left: PaneId, right: PaneId, delta: number): PaneWidths {
  const pct: Record<PaneId, number> = {
    station: w.station,
    inspection: 100 - w.station - w.output,
    output: w.output,
  };
  const lo = MIN_PANE_PCT;
  const hi = 100 - 2 * MIN_PANE_PCT;
  const d = Math.min(
    Math.max(delta, lo - pct[left], pct[right] - hi),
    pct[right] - lo,
    hi - pct[left],
  );
  pct[left] += d;
  pct[right] -= d;
  return clampWidths({ station: pct.station, output: pct.output });
}
