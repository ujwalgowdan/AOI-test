import { create } from "zustand";

/** Units and who works on them. The backend only stores operators and
 *  inspectors (id + name), so units, unit -> operators and operator ->
 *  first-piece inspectors are kept in this browser (localStorage), managed in
 *  Admin and read by the station screen. An empty list for a unit / operator
 *  means "everyone". */
export interface Unit {
  id: string;
  name: string;
  operatorIds: string[];
}

interface UnitsState {
  units: Unit[];
  operatorInspectors: Record<string, string[]>;
  addUnit: (name: string) => void;
  removeUnit: (id: string) => void;
  toggleUnitOperator: (unitId: string, operatorId: string) => void;
  toggleOperatorInspector: (operatorId: string, inspectorId: string) => void;
}

const KEY = "aoi-units-v1";
const DEFAULT_UNITS: Unit[] = [
  { id: "1", name: "Unit 1", operatorIds: [] },
  { id: "2", name: "Unit 2", operatorIds: [] },
];

function load(): Pick<UnitsState, "units" | "operatorInspectors"> {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
    if (raw && Array.isArray(raw.units) && raw.units.length > 0) {
      return { units: raw.units, operatorInspectors: raw.operatorInspectors ?? {} };
    }
  } catch {
    /* fall through to defaults */
  }
  return { units: DEFAULT_UNITS, operatorInspectors: {} };
}

function save(s: Pick<UnitsState, "units" | "operatorInspectors">) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: still works for this tab */
  }
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export const useUnitsStore = create<UnitsState>((set, get) => {
  const commit = (patch: Partial<Pick<UnitsState, "units" | "operatorInspectors">>) => {
    set(patch);
    const { units, operatorInspectors } = get();
    save({ units, operatorInspectors });
  };
  return {
    ...load(),
    addUnit: (name) => {
      const n = name.trim();
      if (!n) return;
      const { units } = get();
      if (units.some((u) => u.name.toLowerCase() === n.toLowerCase())) return;
      const next = Math.max(0, ...units.map((u) => Number(u.id) || 0)) + 1;
      commit({ units: [...units, { id: String(next), name: n, operatorIds: [] }] });
    },
    removeUnit: (id) => commit({ units: get().units.filter((u) => u.id !== id) }),
    toggleUnitOperator: (unitId, operatorId) =>
      commit({
        units: get().units.map((u) =>
          u.id === unitId ? { ...u, operatorIds: toggle(u.operatorIds, operatorId) } : u,
        ),
      }),
    toggleOperatorInspector: (operatorId, inspectorId) => {
      const cur = get().operatorInspectors;
      commit({ operatorInspectors: { ...cur, [operatorId]: toggle(cur[operatorId] ?? [], inspectorId) } });
    },
  };
});

export function pick<T extends { id: string }>(all: T[], ids: string[] | undefined): T[] {
  return ids && ids.length > 0 ? all.filter((p) => ids.includes(p.id)) : all;
}
