# Chrome Web Store listing: StyleLayer

Copy each section into the matching field of the Chrome Web Store Developer Dashboard.

## Store listing tab

**Name** (from the manifest): StyleLayer — personalise any website

**Summary** (from the manifest, 127 of 132 characters):
Restyle any website your way: dark mode, bigger text, accessibility fixes, focus mode and click-to-hide. Optional AI restyling.

**Category:** Accessibility (alternative: Tools)

**Language:** English

**Description:**

```
Make any website look the way you want, in your own browser. StyleLayer adds a side panel where you can restyle the site you're on in a click. Your changes are remembered per site and every one can be undone.

QUICK STYLES
• Dark mode that keeps photos looking natural
• Minimalist: calm colours and generous whitespace
• Larger typography: bigger, airier text
• Custom theme: your own colours and fonts
• 90s GeoCities, just for fun

ACCESSIBILITY AIDS
• Fix low-contrast text (measured against WCAG contrast ratios)
• Dyslexia-friendly letter and word spacing
• Readable typography: comfortable line length and spacing
• Reduce motion: stops animations and smooth scrolling
• Better focus indicators for keyboard users
• Non-colour cues: underlined links and markers for errors and required fields
• Colour-vision filters (protanopia, deuteranopia, tritanopia)
These are aids for your own reading. They don't make a website "WCAG compliant".

FOCUS MODE
Scan the page for pop-ups, ads, cookie walls and sticky banners, and hide only the ones you choose. Headings, main content, forms and navigation are never offered for hiding.

ELEMENT PICKER
Click anything on a page to hide it, enlarge it, simplify it or make it easier to read, and save the rule for the whole site or one page.

YOU STAY IN CONTROL
• Works only on sites you enable, one at a time
• Changes apply per site, per page or everywhere
• Saved and History tabs: switch changes off, edit, undo and redo
• Pause on a site, or reset it to the original in one click
• The website itself is never changed. Links, forms and buttons keep working.

OPTIONAL AI (ADVANCED)
Describe a change in plain words ("calmer and easier to read") and Claude restyles the page, or rebuild a site using a real design system. This needs a small backend you run yourself with your own Anthropic API key. Setup instructions: PROJECT_URL_HERE. Everything else works without it.

PRIVACY
No account, no analytics, no tracking. Your preferences stay in your browser. The optional AI features send a short, redacted page summary only after you agree, and never passwords, form contents or payment details.

Shortcut: Alt+L opens the panel.
```

**Graphics** (in `store/screenshots/`, regenerate with `npm run store:screenshots`):

- Store icon: `icons/icon-128.png`
- Screenshots (1280×800): `01-restyle-any-site.png` to `05-saved-per-site.png`
- Small promo tile (440×280): `promo-tile-440x280.png`

## Privacy practices tab

**Single purpose:**
StyleLayer lets users change how websites look in their own browser (colours, typography, layout and accessibility adjustments, and hiding distractions), with changes saved per site.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `sidePanel` | StyleLayer's whole interface is a side panel next to the page being restyled. |
| `storage` | Saves the user's style changes, undo history and settings locally in the browser. |
| `scripting` | Registers StyleLayer's content script on the sites the user has enabled, so saved styles apply when those sites load. |
| `activeTab` | Reads the current tab's address when the user opens the panel, to show which site they are on and offer to enable it. |
| Host permissions (optional, `*://*/*`) | Not granted at install. Requested for one site at a time, through Chrome's own prompt, only when the user clicks "Enable on <site>", because restyling a page requires access to that site. Users can revoke access per site. |

**Remote code:** No, I am not using remote code. (All JavaScript is in the package. Optional AI responses are data, validated against a fixed schema; only sanitised CSS and a fixed list of style operations are applied, never code.)

**Data usage.** Tick only:

- **Website content.** Only when the user uses an optional AI feature, after consent: a redacted summary of the page's structure, sent to the user's own backend and on to Anthropic to generate the style change.

Leave every other category unticked: personally identifiable information, health, financial and payment, authentication, personal communications, location, web history, user activity.

Then certify all three statements:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** the public address where you host `PRIVACY.md` (see the README's publishing notes).

## Distribution tab

- Visibility: **Public** (or **Unlisted** for a soft launch: only people with the link can install it)
- Regions: all
- Price: free
