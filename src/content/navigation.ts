/**
 * Detects same-document (SPA) navigations. Content scripts run in an isolated world
 * and can't patch the page's history.pushState, but the Navigation API (Chrome 102+)
 * reports them; popstate/hashchange cover the rest.
 */
export function onSoftNavigation(callback: () => void): void {
  let last = location.href;
  const check = () => {
    if (location.href === last) return;
    last = location.href;
    callback();
  };
  const nav = (window as unknown as { navigation?: EventTarget }).navigation;
  nav?.addEventListener("navigatesuccess", check);
  window.addEventListener("popstate", check);
  window.addEventListener("hashchange", check);
}
