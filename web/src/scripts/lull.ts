// Unpacking a big painting and handing it to the graphics card stops the picture for a
// moment. While someone scrolls through a jump that would show, so it waits until he
// is down, or until the scroll rests. Never for long.
let busy = false, moved = 0;

addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });

/** Whether something is going on that must not be interrupted. */
export function flying(now: boolean) { busy = now; }

export async function lull() {
  const since = performance.now();
  while (busy && performance.now() - moved < 250 && performance.now() - since < 5000) await new Promise(go => setTimeout(go, 80));
}
