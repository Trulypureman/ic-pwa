/**
 * Start-up: first draw, files shared into the app, and the offline service worker.
 */
import { takeShared } from './incoming';
import { toast } from '../core/toast';
import { render } from '../features/ic-copy/ic-copy';

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  /* ---------- start ---------- */
  render();
  takeShared();
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (had) toast('A new version is ready.', 'Reload', () => location.reload());
    });
  }
}
