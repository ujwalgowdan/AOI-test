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

/** People on `unitId`, plus people not assigned to any unit. */
export function forUnit<T extends { id: string }>(
  all: T[],
  assign: Assign,
  unitId: string,
  kind: Kind,
): T[] {
  const anywhere = new Set(Object.values(assign).flatMap((u) => u[kind]));
  const here = new Set(assign[unitId]?.[kind] ?? []);
  return all.filter((p) => here.has(p.id) || !anywhere.has(p.id));
}
