/**
 * New app versions reload the page. While a training session is on screen the reload waits, so a
 * session is never cut off, and happens as soon as the session screen closes.
 */
let holds = 0;
let pending: (() => void) | null = null;

/** Hold app updates while a session runs; call the returned function when it ends. */
export function holdUpdates(): () => void {
  holds++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds--;
    if (holds === 0 && pending) {
      const apply = pending;
      pending = null;
      // Let the screen that's closing finish (e.g. saving the session) before reloading.
      window.setTimeout(apply, 500);
    }
  };
}

/** Apply an update now, or once no session holds it back. */
export function applyWhenIdle(apply: () => void) {
  if (holds > 0) pending = apply;
  else apply();
}
