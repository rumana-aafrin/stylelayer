/**
 * Chrome MV3 manifest, generated at build time.
 *
 * Permissions (minimum necessary):
 * - sidePanel: the UI.
 * - storage: saved preferences, history and settings (local to this browser).
 * - scripting: register/inject the content script on sites the user approved.
 * - activeTab: read the current tab's address when the user clicks the toolbar button.
 * - optional_host_permissions: NOT granted at install. StyleLayer asks for one site at a
 *   time, via Chrome's own prompt, when the user clicks "Enable on <site>".
 *
 * The E2E build (STYLELAYER_E2E=1) additionally grants localhost/127.0.0.1 so Playwright
 * can test without clicking Chrome's permission prompt. Never ship that build.
 */
const ICONS = { "16": "icons/icon-16.png", "32": "icons/icon-32.png", "48": "icons/icon-48.png", "128": "icons/icon-128.png" };

export function buildManifest({ e2e }: { e2e: boolean }): chrome.runtime.ManifestV3 {
  return {
    manifest_version: 3,
    name: "StyleLayer — personalise any website",
    short_name: "StyleLayer",
    version: "0.3.0",
    description: "Restyle any website your way: dark mode, bigger text, accessibility fixes, focus mode and click-to-hide. Optional AI restyling.",
    minimum_chrome_version: "116",
    icons: ICONS,
    action: { default_title: "Open StyleLayer", default_icon: ICONS },
    side_panel: { default_path: "sidepanel.html" },
    background: { service_worker: "background.js", type: "module" },
    permissions: ["sidePanel", "storage", "scripting", "activeTab"],
    optional_host_permissions: ["*://*/*"],
    ...(e2e ? { host_permissions: ["http://localhost/*", "http://127.0.0.1/*"] } : {}),
    commands: { _execute_action: { suggested_key: { default: "Alt+L" }, description: "Open StyleLayer" } },
  };
}
