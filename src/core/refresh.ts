/**
 * Button refresh.
 *
 * Many buttons depend on app state (for example "Save PDF" is off until a
 * picture is added, and every button is off while a job runs). Each feature
 * registers its own update function here; refresh() runs them all.
 */
const updaters: Array<() => void> = [];

/** Register a function that updates one feature's buttons. */
export function onRefresh(update: () => void): void {
  updaters.push(update);
}

/** Update every feature's buttons (and redraw the IC page). */
export function refresh(): void {
  for (const update of updaters) update();
}
