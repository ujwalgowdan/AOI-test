import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";

import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/store/session";
import { useUnitsStore } from "@/store/units";

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs font-semibold transition",
        on
          ? "border-[var(--blue)] bg-[var(--blue)] text-[var(--blue-ink)]"
          : "border-[var(--line)] bg-[var(--card)] text-[var(--ink2)] hover:border-[var(--line-strong)]",
      )}
    >
      {children}
    </button>
  );
}

/** Admin: add units, say which operators work on each, and which first-piece
 *  inspectors are assigned to each operator. The station screen reads this. */
export function UnitsCard() {
  const { units, operatorInspectors, addUnit, removeUnit, toggleUnitOperator, toggleOperatorInspector } =
    useUnitsStore();
  const selectedUnit = useSessionStore((s) => s.selectedUnit);
  const setSelectedUnit = useSessionStore((s) => s.setSelectedUnit);
  const [name, setName] = useState("");
  const employees = useQuery({ queryKey: ["employees"], queryFn: api.listEmployees });
  const inspectors = useQuery({ queryKey: ["inspectors"], queryFn: api.listInspectors });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    addUnit(name);
    setName("");
  };

  return (
    <Card className="rounded-xl p-4 lg:col-span-2">
      <h3 className="text-sm font-semibold text-[var(--ink)]">Units</h3>
      <p className="mt-1 text-xs text-[var(--faint)]">
        Pick the operators who work on each unit. A unit with none picked offers every operator.
        Saved in this browser.
      </p>
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New unit name, e.g. Unit 3"
          aria-label="New unit name"
        />
        <Button type="submit" disabled={!name.trim()} className="shrink-0 whitespace-nowrap">
          <Plus className="h-4 w-4" /> Add unit
        </Button>
      </form>

      <ul className="mt-3 divide-y divide-[var(--line)]">
        {units.map((u) => (
          <li key={u.id} className="py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[var(--ink)]">{u.name}</span>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Remove ${u.name}`}
                title={`Remove ${u.name}`}
                className="h-7 w-7 p-0 text-fail"
                onClick={() => {
                  removeUnit(u.id);
                  if (selectedUnit === u.id) setSelectedUnit("");
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={`${u.name} operators`}>
              {(employees.data ?? []).map((e) => (
                <Chip
                  key={e.id}
                  on={u.operatorIds.includes(e.id)}
                  onClick={() => toggleUnitOperator(u.id, e.id)}
                >
                  {e.name}
                </Chip>
              ))}
              {(employees.data ?? []).length === 0 && (
                <span className="text-xs text-[var(--faint)]">Add operators first.</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      <h4 className="mt-2 text-xs font-bold uppercase tracking-wide text-[var(--ink2)]">
        First-piece inspectors per operator
      </h4>
      <ul className="mt-2 divide-y divide-[var(--line)]">
        {(employees.data ?? []).map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="w-32 shrink-0 text-xs font-semibold text-[var(--ink)]">{e.name}</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${e.name} inspectors`}>
              {(inspectors.data ?? []).map((i) => (
                <Chip
                  key={i.id}
                  on={(operatorInspectors[e.id] ?? []).includes(i.id)}
                  onClick={() => toggleOperatorInspector(e.id, i.id)}
                >
                  {i.name}
                </Chip>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
