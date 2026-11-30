import { useState } from "react";

import { ChevronDown, Monitor, ShieldCheck, User, Video } from "lucide-react";

import type { UseCameraResult } from "@/hooks/useCamera";
import { STATION } from "@/lib/console";
import type { Person } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { UNITS, forUnit, useUnitsStore } from "@/store/units";

interface ChipOption {
  id: string;
  label: string;
}

/**
 * A one-line chip that shows rich text but is a real `<select>` underneath
 * (transparent, stretched over the chip), so keyboard, screen readers and
 * the OS picker all behave natively.
 */
function ChipSelect({
  label,
  icon,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  options: ChipOption[];
  placeholder: string;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const empty = !value;
  return (
    <div
      className={cn(
        "relative flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition",
        empty
          ? "border-dashed border-[var(--line-strong)] bg-[var(--card)] text-[var(--faint)]"
          : "border-[var(--line)] bg-[var(--card)] text-[var(--ink)] shadow-sm",
        disabled
          ? "opacity-80"
          : "focus-within:ring-2 focus-within:ring-innotech hover:border-[var(--line-strong)]",
      )}
    >
      <span className={cn("shrink-0", empty ? "text-[var(--faint)]" : "text-innotech")}>
        {icon}
      </span>
      <span className="min-w-0 truncate leading-snug">{empty ? placeholder : children}</span>
      {!disabled && <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--faint)]" />}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-default"
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface Props {
  employees: Person[];
  inspectors: Person[];
  employeeId: string;
  inspectorId: string;
  onEmployee: (id: string) => void;
  onInspector: (id: string) => void;
  unit: string;
  onUnit: (unit: string) => void;
  locked: boolean;
  camera: UseCameraResult;
}

export function ContextBar({
  employees,
  inspectors,
  employeeId,
  inspectorId,
  onEmployee,
  onInspector,
  unit,
  onUnit,
  locked,
  camera,
}: Props) {
  const employee = employees.find((e) => e.id === employeeId);
  const inspector = inspectors.find((i) => i.id === inspectorId);
  const cameras = camera.devices.map((d, i) => ({
    id: d.deviceId,
    label: d.label || `Camera ${i + 1}`,
  }));
  const cameraLabel = cameras.find((c) => c.id === camera.deviceId)?.label;
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const [reopen, setReopen] = useState<"op" | "insp" | null>(null);
  const assign = useUnitsStore((s) => s.assign);
  const names = useUnitsStore((s) => s.names);
  const hidden = useUnitsStore((s) => s.hidden);
  const over = { names, hidden };
  const unitEmployees = forUnit(employees, assign, unit, "operators", over);
  const operatorInspectors = forUnit(inspectors, assign, unit, "inspectors", over);

  return (
    <section aria-label="Session setup" className="flex flex-col gap-2">
      <Field caption="Unit">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Unit">
          {UNITS.map((un) => {
            const u = un.id;
            const on = unit === u;
            return (
              <button
                key={u}
                type="button"
                aria-pressed={on}
                disabled={locked}
                onClick={() => {
                  if (u === unit) return;
                  onUnit(u);
                  const ops = forUnit(employees, assign, u, "operators", over);
                  const insp = forUnit(inspectors, assign, u, "inspectors", over);
                  if (!ops.some((e) => e.id === employeeId)) onEmployee("");
                  if (!insp.some((i) => i.id === inspectorId)) onInspector("");
                }}
                className={cn(
                  "flex h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition",
                  on
                    ? "border-[var(--blue)] bg-[var(--blue)] text-[var(--blue-ink)] shadow-sm"
                    : "border-[var(--line)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--line-strong)]",
                  locked && !on && "opacity-60",
                )}
              >
                <Monitor className="h-3.5 w-3.5" />
                {un.name}
              </button>
            );
          })}
        </div>
      </Field>
      {unit && (
        <div className="grid grid-cols-2 items-start gap-2">
          <Field caption="Operator" className={employee ? "" : "col-span-2"}>
            <Picker
              label="Operator"
              icon={<User className="h-3.5 w-3.5" />}
              value={employee && unitEmployees.some((e) => e.id === employeeId) ? employeeId : ""}
              valueLabel={employee?.name}
              options={unitEmployees.map((e) => ({ id: e.id, label: e.name }))}
              placeholder="Select operator"
              open={!locked && (reopen === "op" || !employee)}
              onToggle={() => setReopen(reopen === "op" ? null : "op")}
              onPick={(id) => {
                onEmployee(id);
                onInspector("");
                setReopen(null);
              }}
              disabled={locked}
            />
          </Field>
          {employee && (
            <Field caption="First-piece inspector">
              <Picker
                label="First-piece inspector"
                icon={<ShieldCheck className="h-3.5 w-3.5" />}
                value={
                  inspector && operatorInspectors.some((i) => i.id === inspectorId)
                    ? inspectorId
                    : ""
                }
                valueLabel={inspector?.name}
                options={operatorInspectors.map((i) => ({ id: i.id, label: i.name }))}
                placeholder="Select"
                open={!locked && (reopen === "insp" || !inspector)}
                onToggle={() => setReopen(reopen === "insp" ? null : "insp")}
                onPick={(id) => {
                  onInspector(id);
                  setReopen(null);
                }}
                disabled={locked}
              />
            </Field>
          )}
        </div>
      )}
      <div className="px-1 text-xs text-[var(--ink2)]">
        {STATION.shift} · {STATION.line} · {today}
      </div>
      {cameras.length > 0 && (
        <Field caption="Camera">
          <ChipSelect
            label="Camera"
            icon={<Video className="h-3.5 w-3.5" />}
            value={camera.deviceId ?? ""}
            onChange={camera.setDeviceId}
            options={cameras}
            placeholder="Select camera"
          >
            <span className="font-semibold text-innotech">{cameraLabel}</span>
          </ChipSelect>
        </Field>
      )}
    </section>
  );
}

/** A chip that opens its option list inline. The list is open on its own
 *  until a choice is made (so unit -> operator -> inspector is three clicks);
 *  clicking the chip afterwards re-opens it to change the choice. */
function Picker({
  label,
  icon,
  value,
  valueLabel,
  options,
  placeholder,
  open,
  onToggle,
  onPick,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  valueLabel?: string;
  options: ChipOption[];
  placeholder: string;
  open: boolean;
  onToggle: () => void;
  onPick: (id: string) => void;
  disabled?: boolean;
}) {
  const empty = !value;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={onToggle}
        className={cn(
          "flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left text-xs transition",
          empty
            ? "border-dashed border-[var(--line-strong)] bg-[var(--card)] text-[var(--faint)]"
            : "border-[var(--line)] bg-[var(--card)] text-[var(--ink)] shadow-sm",
          !disabled && "hover:border-[var(--line-strong)] focus-visible:ring-2 focus-visible:ring-innotech",
        )}
      >
        <span className={cn("shrink-0", empty ? "text-[var(--faint)]" : "text-innotech")}>{icon}</span>
        <span className={cn("min-w-0 flex-1 truncate", !empty && "font-semibold")}>
          {empty ? placeholder : valueLabel}
        </span>
        {!disabled && (
          <ChevronDown
            className="h-3.5 w-3.5 shrink-0 text-[var(--faint)] transition-transform"
            style={{ transform: open ? "rotate(180deg)" : undefined }}
          />
        )}
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={`${label} list`}
          className="max-h-44 overflow-y-auto rounded-lg border bg-[var(--card)] p-1 shadow-md"
          style={{ borderColor: "var(--line-strong)" }}
        >
          {options.length === 0 && (
            <div className="px-2 py-1.5 text-xs text-[var(--faint)]">Nothing to pick yet</div>
          )}
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={o.id === value}
              onClick={() => onPick(o.id)}
              className={cn(
                "block w-full truncate rounded-md px-2 py-1.5 text-left text-xs font-semibold transition",
                o.id === value
                  ? "bg-[var(--blue)] text-[var(--blue-ink)]"
                  : "text-[var(--ink)] hover:bg-[var(--blue-soft)]",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Field({
  caption,
  className,
  children,
}: {
  caption: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="truncate px-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--faint)]">
        {caption}
      </span>
      {children}
    </div>
  );
}
