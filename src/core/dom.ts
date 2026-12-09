/**
 * Tiny DOM helpers used everywhere.
 *
 * $('#id') finds one element. It returns `any` on purpose: the app reads
 * .value, .checked, .disabled and so on from many element types. Write
 * $<HTMLInputElement>('#id') when you want the editor to check the type.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const $ = <T = any>(selector: string): T => document.querySelector(selector) as T;

/** Trimmed value of the input with this id. */
export const sv = (id: string): string => $<HTMLInputElement>('#' + id).value.trim();
/** Whether the checkbox with this id is ticked. */
export const sck = (id: string): boolean => $<HTMLInputElement>('#' + id).checked;
/** Value of the chosen radio button in group `name`. */
export const rv = (name: string): string =>
  document.querySelector<HTMLInputElement>(`input[name=${name}]:checked`)!.value;

/**
 * The element matching `selector` that was clicked (or typed in), or null.
 * Used by lists that handle all their buttons with one listener.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const closest = (e: Event, selector: string): any =>
  (e.target as Element | null)?.closest(selector) ?? null;
