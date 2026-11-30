import {
  type CSSProperties,
  type HTMLAttributes,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import {
  DEFAULT_PANE_WIDTHS,
  PANE_ORDER_KEY,
  PANE_WIDTHS_KEY,
  type PaneId,
  type PaneOrder,
  type PaneWidths,
  dragWidths,
  paneOrder,
  panePct,
  paneWidths,
  swapPanes,
} from "@/lib/panes";

/** Props for a pane header: drag it to swap panes, or Alt + Left/Right. */
export const paneHeaderProps = {
  tabIndex: 0,
  title: "Drag this header to swap panes. Or press Alt + Left/Right.",
  "data-pane-handle": "",
} as const;

const paneAt = (el: Element | null) =>
  el?.closest<HTMLElement>("[data-layout-pane]")?.dataset.layoutPane as PaneId | undefined;
const canArrange = () => matchMedia("(min-width: 1024px)").matches;
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function read<T>(key: string, parse: (v: unknown) => T): T {
  try {
    return parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return parse(null);
  }
}

const Ctx = createContext<{ moveLeft: (p: PaneId) => void }>({ moveLeft: () => {} });

/** Swap button in a pane header: one click moves the pane one place left
 *  (the far-left pane wraps to the far right). Header drag still works. */
export function PaneGrip({ pane }: { pane: PaneId }) {
  const { moveLeft } = useContext(Ctx);
  return (
    <button
      type="button"
      className="pane-grip"
      onClick={() => moveLeft(pane)}
      aria-label="Move pane one position left"
      title="Move pane left"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 4a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4" />
        <path d="M15 16a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4" />
        <path d="M21 11v-3a2 2 0 0 0 -2 -2h-6l3 3m0 -6l-3 3" />
        <path d="M3 13v3a2 2 0 0 0 2 2h6l-3 -3m0 6l3 -3" />
      </svg>
    </button>
  );
}

/**
 * Three-pane arrangement for the Dashboard: swappable (drag a header, click
 * the swap icon, or Alt + Arrow) and resizable (drag a divider, arrows on a
 * focused divider, double-click to reset). Order and widths persist in this
 * browser. CSS `order` keeps every pane mounted, so camera, chat drafts and
 * scroll positions survive a swap.
 *
 * With `three` false (Reports, Admin, Quality) only the station rail and the
 * page are laid out, in the saved station width.
 */
export function PaneLayout({
  three,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { three: boolean }) {
  const [order, setOrder] = useState<PaneOrder>(() => read(PANE_ORDER_KEY, paneOrder));
  const [widths, setWidths] = useState<PaneWidths>(() => read(PANE_WIDTHS_KEY, paneWidths));
  const root = useRef<HTMLDivElement>(null);
  const orderRef = useRef(order);
  orderRef.current = order;
  const gesture = useRef<{
    source: PaneId;
    x: number;
    y: number;
    moving: boolean;
    home: PaneOrder;
  } | null>(null);
  const rsz = useRef<{
    left: PaneId;
    right: PaneId;
    startX: number;
    start: PaneWidths;
    contentW: number;
  } | null>(null);
  const [dragging, setDragging] = useState<PaneId | null>(null);
  const [resizing, setResizing] = useState<number | null>(null);

  const persistOrder = (next: PaneOrder) => {
    orderRef.current = next;
    setOrder(next);
    try {
      localStorage.setItem(PANE_ORDER_KEY, JSON.stringify(next));
    } catch {
      /* layout still works with storage blocked */
    }
  };
  const persistWidths = (next: PaneWidths) => {
    setWidths(next);
    try {
      localStorage.setItem(PANE_WIDTHS_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };

  /** Neighbours glide aside while the order changes (FLIP). */
  const glide = (mutate: () => void) => {
    const el = root.current;
    if (!el || reducedMotion()) {
      mutate();
      return;
    }
    const slots = Array.from(el.querySelectorAll<HTMLElement>("[data-layout-pane]"));
    const before = new Map(slots.map((s) => [s, s.getBoundingClientRect()]));
    flushSync(mutate);
    for (const s of slots) {
      const b = before.get(s);
      if (!b) continue;
      const a = s.getBoundingClientRect();
      const dx = b.left - a.left;
      if (dx) {
        s.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], {
          duration: 220,
          easing: "cubic-bezier(.2,.6,.2,1)",
        });
      }
    }
  };

  const moveLeft = (p: PaneId) => {
    const cur = orderRef.current;
    const i = cur.indexOf(p);
    if (i < 0) return;
    const next =
      i === 0 ? ([...cur.slice(1), p] as PaneOrder) : swapPanes(cur, p, cur[i - 1] as PaneId);
    glide(() => persistOrder(next));
  };

  // Esc cancels an in-flight drag and restores the order it started from.
  // biome-ignore lint/correctness/useExhaustiveDependencies: handlers read refs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const g = gesture.current;
      if (!g) return;
      gesture.current = null;
      setDragging(null);
      if (g.moving) glide(() => persistOrder(g.home));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Pane order used for columns: on non-dashboard pages only the rail and
  // the page are laid out, rail first.
  const visual: PaneId[] = three ? order : ["station", "inspection"];
  const n = visual.length;
  const cw = `(100% - ${n - 1} * var(--gap))`;
  const columns = visual.map((p, i) =>
    i === n - 1 ? "minmax(0, 1fr)" : `calc(${cw} * ${panePct(widths, p) / 100})`,
  );
  const dividerLeft = (i: number) => {
    const w = `(100% - 2 * var(--pad) - ${n - 1} * var(--gap))`;
    const sum = visual
      .slice(0, i + 1)
      .map((p) => `${w} * ${panePct(widths, p) / 100}`)
      .join(" + ");
    return `calc(var(--pad) + ${sum} + ${i + 1} * var(--gap) - var(--gap) / 2)`;
  };
  const dividers = three
    ? [0, 1].map((i) => ({ i, left: order[i] as PaneId, right: order[i + 1] as PaneId }))
    : [];

  const style = {
    ...props.style,
    "--pane-columns": columns.join(" "),
    "--order-station": visual.indexOf("station"),
    "--order-inspection": visual.indexOf("inspection"),
    "--order-output": three ? order.indexOf("output") : 2,
  } as CSSProperties;

  const columnAt = (clientX: number): number => {
    const el = root.current;
    if (!el) return 0;
    const cs = getComputedStyle(el);
    const gap = Number.parseFloat(cs.columnGap) || 12;
    const padL = Number.parseFloat(cs.paddingLeft) || 12;
    const padR = Number.parseFloat(cs.paddingRight) || 12;
    const total = el.clientWidth - padL - padR - 2 * gap;
    let x = el.getBoundingClientRect().left + padL;
    const cur = orderRef.current;
    for (let i = 0; i < cur.length; i++) {
      const pct =
        i === cur.length - 1
          ? 100 - cur.slice(0, i).reduce((s, q) => s + panePct(widths, q), 0)
          : panePct(widths, cur[i] as PaneId);
      const w = (total * pct) / 100;
      if (clientX < x + w + gap / 2) return i;
      x += w + gap;
    }
    return cur.length - 1;
  };

  return (
    <Ctx.Provider value={{ moveLeft }}>
      <div
        {...props}
        className={`pane-shell ${props.className ?? ""}`}
        ref={root}
        style={style}
        data-pane-drag={dragging ?? undefined}
        onPointerDownCapture={(e) => {
          const el = e.target as HTMLElement;
          if (
            !three ||
            !canArrange() ||
            e.button !== 0 ||
            el.closest("button, a, input, textarea, select, .pane-divider") ||
            !el.closest("[data-pane-handle]")
          )
            return;
          const source = paneAt(el);
          if (!source) return;
          gesture.current = { source, x: e.clientX, y: e.clientY, moving: false, home: order };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (!g) return;
          if (!g.moving && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
          if (!g.moving) {
            g.moving = true;
            setDragging(g.source);
          }
          e.preventDefault();
          const cur = orderRef.current;
          const from = cur.indexOf(g.source);
          const to = columnAt(e.clientX);
          if (to !== from) {
            const next = cur.filter((p) => p !== g.source) as PaneId[];
            next.splice(to, 0, g.source);
            glide(() => persistOrder(next as PaneOrder));
          }
        }}
        onPointerUp={(e) => {
          gesture.current = null;
          setDragging(null);
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          const g = gesture.current;
          gesture.current = null;
          setDragging(null);
          if (g?.moving) glide(() => persistOrder(g.home));
        }}
        onKeyDown={(e) => {
          if (
            !three ||
            !canArrange() ||
            !e.altKey ||
            !["ArrowLeft", "ArrowRight"].includes(e.key) ||
            !(e.target as HTMLElement).matches("[data-pane-handle]")
          )
            return;
          const source = paneAt(e.target as HTMLElement);
          if (!source) return;
          const target = order[order.indexOf(source) + (e.key === "ArrowLeft" ? -1 : 1)];
          if (target) {
            e.preventDefault();
            glide(() => persistOrder(swapPanes(order, source, target)));
          }
        }}
      >
        {children}
        {dividers.map((d) => (
          // biome-ignore lint/a11y/useSemanticElements: a draggable splitter is a separator role
          <div
            key={`${d.left}|${d.right}`}
            className={`pane-divider${resizing === d.i ? " on" : ""}`}
            style={{ left: dividerLeft(d.i) }}
            role="separator"
            aria-orientation="vertical"
            tabIndex={0}
            aria-label={`Resize ${d.left} and ${d.right} panes`}
            title="Drag to resize · double-click to reset"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              const el = root.current;
              if (!el) return;
              const cs = getComputedStyle(el);
              const gap = Number.parseFloat(cs.columnGap) || 12;
              const contentW =
                el.clientWidth -
                (Number.parseFloat(cs.paddingLeft) || 12) -
                (Number.parseFloat(cs.paddingRight) || 12) -
                2 * gap;
              rsz.current = {
                left: d.left,
                right: d.right,
                startX: e.clientX,
                start: widths,
                contentW,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
              setResizing(d.i);
            }}
            onPointerMove={(e) => {
              const g = rsz.current;
              if (!g) return;
              e.preventDefault();
              setWidths(
                dragWidths(g.start, g.left, g.right, ((e.clientX - g.startX) / g.contentW) * 100),
              );
            }}
            onPointerUp={(e) => {
              const g = rsz.current;
              rsz.current = null;
              setResizing(null);
              if (g)
                persistWidths(
                  dragWidths(g.start, g.left, g.right, ((e.clientX - g.startX) / g.contentW) * 100),
                );
            }}
            onPointerCancel={() => {
              rsz.current = null;
              setResizing(null);
            }}
            onDoubleClick={() => persistWidths({ ...DEFAULT_PANE_WIDTHS })}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
              e.preventDefault();
              persistWidths(dragWidths(widths, d.left, d.right, e.key === "ArrowRight" ? 1 : -1));
            }}
          />
        ))}
        {resizing !== null && (
          <div className="pane-readout" aria-hidden="true">
            {order.map((p) => `${panePct(widths, p)}%`).join(" · ")}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
