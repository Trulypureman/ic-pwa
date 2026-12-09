/**
 * Long jobs (making a PDF, unlocking…): only one at a time, with a
 * "working" overlay and friendly error message.
 */
import { $ } from './dom';
import { refresh } from './refresh';
import { state } from './state';
import { toast } from './toast';

/**
 * Wrap a button handler so it: does nothing while another job runs,
 * disables buttons meanwhile, and shows a toast if it fails.
 */
export const job = (fn: () => unknown | Promise<unknown>) => async (): Promise<void> => {
  if (state.busy) return;
  state.busy = true;
  refresh();
  try {
    await fn();
  } catch {
    toast('Something went wrong. Please try again.');
  } finally {
    state.busy = false;
    refresh();
  }
};

/** Show the "working" overlay with this message, or hide it with ''. */
export const busyMsg = (message: string): void => {
  const overlay = $<HTMLElement>('#bz');
  overlay.hidden = !message;
  if (message) overlay.querySelector('span')!.textContent = message;
};
