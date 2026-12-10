/**
 * Focus-mode heuristics. Pure data + small helpers; detection runs in the content
 * script (content/distractions.ts). Nothing is hidden until the user approves it.
 */
export const DISTRACTION_PATTERNS: { re: RegExp; reason: string }[] = [
  { re: /(^|[-_\s])(ad|ads|advert|advertisement|adslot|ad-slot|sponsor|sponsored|dfp|gpt)([-_\s]|$)/i, reason: "Looks like an advertisement" },
  { re: /promo|banner|upsell|offer|deal-of/i, reason: "Promotional banner" },
  { re: /newsletter|subscribe|signup-modal|email-capture/i, reason: "Newsletter or sign-up prompt" },
  { re: /cookie|consent|gdpr/i, reason: "Cookie/consent overlay" },
  { re: /popup|modal-backdrop|overlay|interstitial|paywall-overlay/i, reason: "Overlay or popup" },
  { re: /related|recommended|trending|you-may-like|outbrain|taboola/i, reason: "Recommended content" },
  { re: /social-share|share-bar|sharing|follow-us/i, reason: "Social sharing widget" },
  { re: /chat-widget|intercom|drift-|livechat/i, reason: "Chat widget" },
];

export const AD_IFRAME_HOSTS = /doubleclick\.net|googlesyndication\.com|amazon-adsystem\.com|adnxs\.com|taboola\.com|outbrain\.com|criteo\./i;

/** Elements that must never be suggested for hiding. */
export const ESSENTIAL_SELECTOR =
  "main, [role='main'], article, h1, form:has(input:not([type='hidden']), textarea, select), input:not([type='hidden']), textarea, select, [role='search'], [type='search'], [aria-modal='true'][role='dialog']:has(form)";
