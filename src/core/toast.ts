/**
 * Toast: the short message bar at the bottom of the screen.
 *
 * toast('PDF saved') shows a message for 3 seconds.
 * toast('Saved', 'Undo', fn) adds a button and stays for 8 seconds.
 */
import { $ } from './dom';

type ToastListener = (message: string) => void;
const listeners: ToastListener[] = [];

/** Run `fn` each time a toast is shown (used to colour success and error messages). */
export function onToast(fn: ToastListener): void {
  listeners.push(fn);
}

let timer = 0;
export function toast(message: string, action?: string, onAction?: () => void): void {
  for (const fn of listeners) fn(message);
  const bar = $('#tst') as HTMLElement;
  const button = bar.querySelector('button') as HTMLButtonElement;
  (bar.querySelector('span') as HTMLElement).textContent = message;
  button.hidden = !action;
  if (action) {
    button.textContent = action;
    button.onclick = () => {
      bar.classList.remove('on');
      onAction?.();
    };
  }
  bar.classList.add('on');
  clearTimeout(timer);
  timer = window.setTimeout(() => bar.classList.remove('on'), action ? 8e3 : 3e3);
}
