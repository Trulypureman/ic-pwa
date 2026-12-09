/**
 * Order numbers for bookings: a prefix + 6 random digits (e.g. STMP482913).
 * Numbers already issued on this phone are remembered and never reused.
 */

function usedNumbers(): string[] {
  try {
    return JSON.parse(localStorage.serUsed || '[]');
  } catch {
    return [];
  }
}

/** A new, unused order number with this prefix. */
export function newSer(prefix: string): string {
  const used = usedNumbers();
  let id: string;
  do id = prefix + (100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  while (used.includes(id));
  return id;
}

/** Remember that this number was used (keeps the last 2000). */
export function markSer(id: string): void {
  try {
    const used = usedNumbers();
    if (!used.includes(id)) used.push(id);
    localStorage.serUsed = JSON.stringify(used.slice(-2000));
  } catch {
    /* storage blocked: numbers are still random */
  }
}
