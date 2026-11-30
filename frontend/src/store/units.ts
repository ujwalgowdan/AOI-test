import { create } from "zustand";

/** Units and who works on them. The backend stores operators and inspectors
 *  as id + name only, so which unit each belongs to is kept in this browser
 *  (localStorage). It is managed in Admin (Unit 1 / Unit 2 toggle) and read by
 *  the station setup. A person assigned to no unit at all (for example added
 *  before units existed) is offered on every unit. */
export const UNITS = [
  { id: "1", name: "Unit 1" },
  { id: "2", name: "Unit 2" },
] as const;

export type Kind = "operators" | "inspectors";
type Assign = Record<string, Record<Kind, string[]>>;

interface UnitsState {
  assign: Assign;
  /** Put a person on a unit (used when Admin adds one while a unit is selected). */
  assignTo: (unitId: string, kind: Kind, personId: string) => void;
  /** Per-unit display-name overrides and hidden people, keyed unit|kind|id. */
  names: Record<string, string>;
  hidden: Record<string, true>;
  setName: (unitId: string, kind: Kind, personId: string, name: string) => void;
  hide: (unitId: string, kind: Kind, personId: string) => void;
}

const OKEY = "aoi-unit-overrides-v1";
const pk = (u: string, k: Kind, id: string) => `${u}|${k}|${id}`;
function loadOver(): { names: Record<string, string>; hidden: Record<string, true> } {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(OKEY) ?? "null");
    if (raw && typeof raw === "object") return { names: raw.names ?? {}, hidden: raw.hidden ?? {} };
  } catch {
    /* fall through */
  }
  return { names: {}, hidden: {} };
}
function saveOver(names: Record<string, string>, hidden: Record<string, true>) {
  try {
    globalThis.localStorage?.setItem(OKEY, JSON.stringify({ names, hidden }));
  } catch {
    /* storage unavailable */
  }
}

/** True when the person belongs to this unit and no other one, so a change
 *  can safely go to the backend. Otherwise it stays local to the unit. */
export function isExclusive(assign: Assign, unitId: string, kind: Kind, id: string): boolean {
  if (!(assign[unitId]?.[kind] ?? []).includes(id)) return false;
  return !Object.entries(assign).some(([u, v]) => u !== unitId && v[kind].includes(id));
}

const KEY = "aoi-unit-people-v1";
const empty = (): Assign => ({
  "1": { operators: [], inspectors: [] },
  "2": { operators: [], inspectors: [] },
});

function load(): Assign {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
    if (raw && typeof raw === "object") return { ...empty(), ...raw };
  } catch {
    /* fall through */
  }
  return empty();
}

export const useUnitsStore = create<UnitsState>((set, get) => ({
  assign: load(),
  ...loadOver(),
  setName: (u, k, id, name) => {
    const names = { ...get().names, [pk(u, k, id)]: name };
    set({ names });
    saveOver(names, get().hidden);
  },
  hide: (u, k, id) => {
    const hidden = { ...get().hidden, [pk(u, k, id)]: true as const };
    set({ hidden });
    saveOver(get().names, hidden);
  },
  assignTo: (unitId, kind, personId) => {
    const cur = get().assign;
    const unit = cur[unitId] ?? { operators: [], inspectors: [] };
    if (unit[kind].includes(personId)) return;
    const next = { ...cur, [unitId]: { ...unit, [kind]: [...unit[kind], personId] } };
    set({ assign: next });
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: still works for this tab */
    }
  },
}));

type Over = { names: Record<string, string>; hidden: Record<string, true> };

/** People on `unitId` (plus people not assigned to any unit), with this unit's
 *  own display names and without people removed from this unit. */
export function forUnit<T extends { id: string; name?: string }>(
  all: T[],
  assign: Assign,
  unitId: string,
  kind: Kind,
  over?: Over,
): T[] {
  const anywhere = new Set(Object.values(assign).flatMap((u) => u[kind]));
  const here = new Set(assign[unitId]?.[kind] ?? []);
  return all
    .filter((p) => (here.has(p.id) || !anywhere.has(p.id)) && !over?.hidden[pk(unitId, kind, p.id)])
    .map((p) => {
      const n = over?.names[pk(unitId, kind, p.id)];
      return n ? { ...p, name: n } : p;
    });
}
