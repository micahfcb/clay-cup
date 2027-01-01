// App plumbing shared by every screen. Keep it.

/** The build id that scripts/stamp.js writes into index.html. */
export function buildId() {
  return document.querySelector('meta[name="build"]')?.content ?? 'dev';
}

/** Shows "Build <id>" in every [data-build-label] element, so the user can tell which build a phone runs. */
export function showBuildLabel() {
  for (const el of document.querySelectorAll('[data-build-label]')) el.textContent = `Build ${buildId()}`;
}

/** Asks the browser to keep this site's storage. Home Screen apps usually get it. */
export function askToKeepStorage() {
  try { navigator.storage?.persist?.(); } catch { /* not supported */ }
}

/** True when the user asked the system for less motion. Read it before any JS animation. */
export function prefersReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Loads the page again past the browser's own copy. After a new release the old copy can ask for files that are gone. */
export function freshPage() {
  const to = new URL(location.href); to.searchParams.set('fresh', Date.now().toString(36)); location.replace(to);
}

/** When a part of the game cannot load, gets a fresh page, once per visit. */
export function healOldPage() {
  addEventListener('vite:preloadError', () => {
    try { if (sessionStorage.getItem('healed')) return; sessionStorage.setItem('healed', '1'); } catch { return; }
    freshPage();
  });
}
