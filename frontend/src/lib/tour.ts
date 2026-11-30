import { driver } from "driver.js";
import "driver.js/dist/driver.css";

/** Guided walkthrough of the console (driver.js). Steps whose target is not on
 *  screen (e.g. End session before a session starts) are skipped. */
export function startTour() {
  const steps = [
    {
      element: '[data-tour="station"]',
      popover: {
        title: "Station panel",
        description:
          "Session setup, Start session, Reports and Quality live here. Drag a pane header (or use its swap icon) to swap panes, and drag the dividers to resize them.",
      },
    },
    {
      element: '[data-tour="setup"]',
      popover: {
        title: "Session setup",
        description:
          "Pick Unit 1 or Unit 2, then the operator, then that operator's first-piece inspector.",
      },
    },
    {
      element: '[data-tour="start"]',
      popover: { title: "Start session", description: "Starts the session once setup is done." },
    },
    {
      element: '[data-tour="camera"]',
      popover: {
        title: "Inspection camera",
        description: "Live view with Zoom and Capture right on the feed. Space also captures.",
      },
    },
    {
      element: '[data-tour="assistant"]',
      popover: {
        title: "BuLLM Assistant",
        description: "Ask about today's tests, failures and reports.",
      },
    },
    {
      element: '[data-tour="output"]',
      popover: {
        title: "Output",
        description: "Last capture verdict, daily summary and capture history.",
      },
    },
    {
      element: '[data-tour="reports"]',
      popover: {
        title: "Reports and Quality",
        description: "Reports and the SPC chart are in the left panel.",
      },
    },
    {
      element: '[data-tour="end"]',
      popover: { title: "End session", description: "Ends the active session." },
    },
  ].filter((s) => document.querySelector(s.element));
  driver({ showProgress: true, allowClose: true, steps }).drive();
}
