/**
 * Staff code (stored as a salted hash; called PIN in code) and the unlocked session.
 *
 * The code only keeps staff screens out of customers' sight on a shared phone.
 * It is not real security: the app's code is public. Only a salted hash of the
 * code is stored. Unlocking lasts until 1 hour without a tap, or until the app
 * is closed (the session lives in memory only).
 */
import { shouldLock } from './order-book';

const KEY = 'staffPin';

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function hash(salt: string, pin: string) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)));
}

export const validPin = (pin: string) => /^\d{4,6}$/.test(pin);

/** Has staff mode been set up on this phone? */
export function hasPin(): boolean {
  try {
    return !!localStorage[KEY];
  } catch {
    return false;
  }
}

export async function setPin(pin: string): Promise<void> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  localStorage[KEY] = JSON.stringify({ salt, hash: await hash(salt, pin) });
}

export async function checkPin(pin: string): Promise<boolean> {
  try {
    const { salt, hash: h } = JSON.parse(localStorage[KEY]);
    return (await hash(salt, pin)) === h;
  } catch {
    return false;
  }
}

export function forgetPin(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

/* ---------- unlocked session (memory only) ---------- */
let unlocked = false,
  lastActive = 0;
export const isUnlocked = () => {
  if (unlocked && shouldLock(lastActive, Date.now())) unlocked = false;
  return unlocked;
};
export const unlock = () => {
  unlocked = true;
  lastActive = Date.now();
};
export const lock = () => {
  unlocked = false;
};
/** Call on every tap or key press while unlocked. */
export const touch = () => {
  if (isUnlocked()) lastActive = Date.now();
};
