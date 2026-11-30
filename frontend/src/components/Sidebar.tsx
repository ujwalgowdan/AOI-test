import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, useLocation } from "react-router-dom";

import { PaneGrip, PaneLayout, paneHeaderProps } from "@/components/PaneLayout";
import { STATION } from "@/lib/console";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/store/session";

type SlotName = "setup" | "start" | "output";
const SlotsContext = createContext<Record<SlotName, HTMLElement | null>>({
  setup: null,
  start: null,
  output: null,
});

/** Renders `children` into the station rail (Session setup, Start session,
 *  End session) or the Output pane. The page (Dashboard) keeps owning the state
 *  behind them (camera, readiness), so moving the controls changes placement,
 *  not behaviour. */
export function SidebarSlot({ name, children }: { name: SlotName; children: React.ReactNode }) {
  const el = useContext(SlotsContext)[name];
  return el ? createPortal(children, el) : null;
}

/** Station rail + page, laid out as swappable / resizable panes. On the
 *  Dashboard there are three (station, inspection, output); elsewhere the rail
 *  sits beside the page. Lives in the App shell, outside the page
 *  ErrorBoundary, so navigation stays available even when a page fails. */
export function SidebarLayout({ children }: { children: React.ReactNode }) {
  const [setup, setSetup] = useState<HTMLElement | null>(null);
  const [start, setStart] = useState<HTMLElement | null>(null);
  const [output, setOutput] = useState<HTMLElement | null>(null);
  const { pathname } = useLocation();
  const session = useSessionStore((s) => s.session);
  const employeeId = useSessionStore((s) => s.selectedEmployeeId);
  const inspectorId = useSessionStore((s) => s.selectedInspectorId);
  const active = !!session?.active;
  const setupDone = active || (!!employeeId && !!inspectorId);
  const onDashboard = pathname === "/";

  return (
    <SlotsContext.Provider value={{ setup, start, output }}>
      <PaneLayout three={onDashboard}>
        <aside
          aria-label="Session and navigation"
          data-layout-pane="station"
          data-tour="station"
          className="pane flex flex-col gap-3 p-3"
        >
          <div
            className="pane-h"
            style={{ border: "none", padding: "2px 2px 0" }}
            {...(onDashboard ? paneHeaderProps : {})}
          >
            {onDashboard && <PaneGrip pane="station" />}
            <span className="picon">◆</span>Station - {STATION.name}
          </div>
          <nav aria-label="Main" className="flex flex-1 flex-col gap-2.5">
            <div className={cn("stage", setupDone && "done")} data-tour="setup">
              <span className="stage-nm">
                <span className="flex-1">Session setup</span>
                {setupDone && (
                  <span className="chevok" aria-hidden="true">
                    ✓
                  </span>
                )}
              </span>
              <div className="stage-st">Unit · operator · first-piece inspector</div>
              <div ref={setSetup} data-slot="setup" className="mt-2 empty:hidden" />
            </div>

            <div ref={setStart} data-slot="start" data-tour="start" className="empty:hidden" />

            {!onDashboard && <RailLinks className="mt-auto" />}
          </nav>
        </aside>
        <main data-layout-pane="inspection" className="flex min-h-0 flex-col lg:overflow-y-auto">
          {children}
        </main>
        {onDashboard && (
          <div ref={setOutput} data-layout-pane="output" className="flex min-h-0 flex-col" />
        )}
      </PaneLayout>
    </SlotsContext.Provider>
  );
}

/** Admin, Reports, Quality and admin sign-out cards. They live in the Output pane on the Dashboard
 *  (above End session) and in the station rail on the other pages, so the
 *  pages stay reachable from everywhere. */
export function RailLinks({ className }: { className?: string }) {
  const { pathname } = useLocation();
  const adminToken = useSessionStore((s) => s.adminToken);
  const setAdminToken = useSessionStore((s) => s.setAdminToken);
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {pathname !== "/" && (
        <NavLink to="/" end className="stage">
          <span className="stage-nm">
            <span className="flex-1">Dashboard</span>
          </span>
          <div className="stage-st">Session setup · camera · output</div>
        </NavLink>
      )}
      <NavLink to="/settings" className={cn("stage", pathname === "/settings" && "active")}>
        <span className="stage-nm">
          <span className="flex-1">Admin</span>
        </span>
        <div className="stage-st">
          {adminToken ? "Signed in · operators · inspectors" : "Sign in · operators · inspectors"}
        </div>
      </NavLink>

      <NavLink
        to="/reports"
        data-tour="reports"
        className={cn("stage", pathname === "/reports" && "active")}
      >
        <span className="stage-nm">
          <span className="flex-1">Reports</span>
        </span>
        <div className="stage-st">Pass rate · ZIP · PDF range</div>
      </NavLink>

      <NavLink
        to="/quality/spc"
        className={cn("stage", pathname.startsWith("/quality") && "active")}
      >
        <span className="stage-nm">
          <span className="flex-1">Quality</span>
        </span>
        <div className="stage-st">SPC chart</div>
      </NavLink>

      {adminToken && (
        <button
          type="button"
          className="stage cursor-pointer"
          onClick={() => setAdminToken(null)}
        >
          <span className="stage-nm">
            <span className="flex-1">Sign out (admin)</span>
          </span>
          <div className="stage-st">Ends the admin sign-in</div>
        </button>
      )}
    </div>
  );
}

/** Compact, always-visible controls for the Output pane footer: Admin login /
 *  sign out, Reports and Quality as small buttons in one wrapped row. */
export function OutputDock() {
  const adminToken = useSessionStore((s) => s.adminToken);
  const setAdminToken = useSessionStore((s) => s.setAdminToken);
  const btn =
    "inline-flex h-8 flex-1 items-center whitespace-nowrap justify-center rounded-lg border px-3 text-xs font-semibold transition hover:border-[var(--line-strong)]";
  const style = { borderColor: "var(--line)", background: "var(--card)", color: "var(--ink)" };
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Admin, reports and quality">
      <NavLink to="/settings" className={btn} style={style}>
        {adminToken ? "Admin" : "Admin login"}
      </NavLink>
      {adminToken && (
        <button type="button" className={btn} style={style} onClick={() => setAdminToken(null)}>
          Admin logout
        </button>
      )}
      <NavLink to="/reports" data-tour="reports" className={btn} style={style}>
        Reports
      </NavLink>
      <NavLink to="/quality/spc" className={btn} style={style}>
        Quality
      </NavLink>
    </div>
  );
}
