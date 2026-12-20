/**
 * The tiles on the staff dashboard. Each staff tool is one section.
 *
 * To add a staff tool later:
 *  1. Add its screen to index.html: `<div class="view" id="vSomething" hidden>`.
 *  2. Register the view and its title in `src/core/nav.ts` (VIEWS and TTL).
 *  3. Put its code in `src/features/staff/<tool>.ts` with an `init()` that calls
 *     `addSection(...)` and `lockedView(...)` (see `orders.ts`).
 *  4. Call that `init()` from `src/main.ts`, next to the other staff ones.
 */

export type StaffSection = {
  /** The view to open (a key of VIEWS in core/nav.ts). */
  view: string;
  title: string;
  /** Short line under the title; can change, e.g. "3 open orders". */
  note: () => string;
  /** Inner SVG markup for a 24 × 24 line icon. */
  icon: string;
};

const sections: StaffSection[] = [];
export const addSection = (s: StaffSection) => void sections.push(s);
export const allSections = (): readonly StaffSection[] => sections;

/* Views that need the staff code. staff.ts guards each one. */
const locked: string[] = [];
export const lockedView = (view: string) => void locked.push(view);
export const lockedViews = (): readonly string[] => locked;

/* Ask the dashboard to redraw (e.g. after orders change). Set by staff.ts. */
let redraw = () => {};
export const onDashboardRedraw = (fn: () => void) => void (redraw = fn);
export const redrawDashboard = () => redraw();
