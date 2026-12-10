# Design-system manifest format

**Rebuild with design system** maps elements on a website to components of a real design system, then applies that system's CSS classes and theme tokens. StyleLayer never invents components: everything it may apply must be listed in a manifest (or verified through an MCP server, see below).

Working examples are in [`examples/design-system/`](../examples/design-system/). Serve them with `npm run example:ds`. There are two:

- `northwind-ds.json`: a small example system called Northwind.
- `eddie-ds.json`: Eddie, generated from that real design system's published packages by [`scripts/build-eddie-manifest.mjs`](../scripts/build-eddie-manifest.mjs).

## Where the manifest lives

Host the JSON file anywhere the **backend** can fetch it:

- `https://…`, or
- `http://localhost…` / `http://127.0.0.1…` for local development.

In the side panel, go to **Settings → Design system**, choose **Manifest** and enter its URL. Fetching is done by the backend, not the browser. It has a 10 s timeout and a 2 MB limit per file, and no cookies or credentials are sent.

## Schema

```jsonc
{
  "name": "Northwind Example DS",          // required, ≤ 80 chars
  "version": "0.1.0",                       // optional
  "stylesheets": [                          // ≤ 10 absolute URLs (same rules as above)
    "https://ds.example.com/dist/components.css"
  ],
  "themes": [                               // ≤ 10; the AI picks one, falling back to the first
    {
      "name": "light",
      "tokens": { "--nw-brand": "#3b5bdb", "--nw-surface": "#ffffff" }
    },
    {
      "name": "dark",
      "tokens": { "--nw-brand": "#91a7ff", "--nw-surface": "#15171c" }
    }
  ],
  "components": [                           // 1–150
    {
      "name": "Button",                     // required, ≤ 80 chars
      "description": "Triggers an action.", // helps the model choose; ≤ 1000 chars
      "classes": {
        "base": ["nw-button"],              // always applied for this component (≤ 10)
        "variants": {                       // optional, each adds to base (≤ 10 per variant)
          "primary": ["nw-button--primary"]
        }
      },
      "guidelines": "One primary button per view.", // optional, ≤ 2000 chars
      "props": []                           // optional, informational
    }
  ]
}
```

The schema is enforced by `DesignSystemManifestSchema` in `src/design-system/manifest.ts`. A manifest that doesn't match is rejected with the validation error.

## Rules

- **Classes are the contract.** An element can only receive classes listed for the chosen component: `base`, plus those of the chosen variant. Any other class the model proposes is dropped. Class names must match `^[A-Za-z_-][A-Za-z0-9_-]*$`.
- **Mappings need confidence.** Mappings with confidence below 0.6 are skipped, and those elements keep their original design. The panel says how many.
- **Tokens are CSS custom properties.** Names must be valid `--custom-property` names. Values are sanitised like any other CSS, and switching themes swaps which token set is active.
- **Stylesheets are sanitised.**
  - One level of `@import` is inlined, but only from the same origins as the listed stylesheets.
  - Relative `url()`s are resolved against the stylesheet.
  - `url()`s pointing anywhere other than the stylesheets' own origins (or `data:` images) are removed.
  - Script vectors (`expression()`, `javascript:` and similar) are stripped.
- **Write the CSS against your tokens.** Your component CSS should use the theme tokens (`var(--nw-brand)`), so theme switching works.
- **Use specific selectors.** Websites have their own CSS. Single-class selectors usually work well, because StyleLayer's sheet is injected late. If a site's own rules win, raise specificity in your design-system CSS, not with `!important` everywhere.

## Web-component design systems

StyleLayer applies a design system by adding classes to a website's existing elements. A component whose styles live inside a web component's shadow DOM can't be applied that way. Only list classes that a global stylesheet styles, such as light-DOM component CSS and utilities. The Eddie generator checks that every class it lists is defined in the stylesheets it loads.

## Token-styled elements

Elements that no component covers (the site's own buttons, inputs, cards, tables and so on) are styled with CSS built only from the design system's tokens. It works like this:

- Claude receives the token names. These are the semantic tier, meaning tokens whose value is an alias such as `var(--…)`, minus chart, motion and layering tokens, up to 500 names.
- Every declaration in the returned CSS is checked, first by the backend and again by the extension. A declaration is deleted if it references a custom property the manifest's themes don't define, or if it redefines any custom property other than StyleLayer's own `--sl-*`. The panel reports how many were removed.
- In MCP mode, a token counts as real only if its name appears in the MCP tool results Claude received.

Because the CSS uses `var()`, switching the theme restyles these elements too. Name your semantic tokens by role (button, form, surface, border, link) to get the best mapping.

## Using an MCP server instead

Set `DS_MCP_URL` (and optionally `DS_MCP_TOKEN`, `DS_MCP_NAME`) in the backend's `.env`, then choose **MCP** in Settings. During the request, Claude queries the MCP server for components. The backend then keeps only the component names and classes that actually appear in the MCP tool results.

The MCP server must be reachable **from Anthropic's API**, so a `localhost` server won't work. This path is implemented and unit-tested against a mocked client, but has **not yet been tested against a real MCP server**. Use **Test MCP connection** in Settings to check yours.

If you can, prefer the manifest: it is deterministic, cheap, and the catalogue is visible.
