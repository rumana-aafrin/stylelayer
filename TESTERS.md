# Try StyleLayer: a 10-minute test drive

StyleLayer is a Chrome extension that restyles any website to suit you: darker, calmer, bigger, easier to read, or free of clutter. It never changes the site itself, only how it looks in your browser, and every change can be undone.

Thanks for testing it. It's an early prototype. Things will break, and that's exactly what I want to hear about.

## 1. Install (2 minutes)

1. Unzip `stylelayer-0.3.0.zip` from the Releases page. You'll get a folder called `stylelayer`. (Downloaded the whole repository instead? Use its `extension` folder.)
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the **`stylelayer`** folder: the one that contains `manifest.json`.
5. Click the puzzle-piece icon in Chrome's toolbar and **pin StyleLayer**.

Chrome will show a "developer mode extensions" warning. That's normal for anything not installed from the Chrome Web Store.

## 2. Turn it on for a site

1. Open a text-heavy website: a Wikipedia article, a news story or a blog post.
2. Click the **StyleLayer** icon, or press **Alt+L**. A panel opens on the right.
3. Click **Enable on <site>** and accept Chrome's prompt. StyleLayer only gets access to that one site.

## 3. Things to try (no account or AI needed)

**Presets** (Create tab, Quick actions)
- **Dark mode** on a bright site, then reload the page: it stays dark.
- **Larger typography**, then **Minimalist** on top of it.
- **90s GeoCities**, just for fun.

**Accessibility** (open the Accessibility panel)
- **Fix low contrast text** on a site with faint grey text.
- **Dyslexia-friendly**, **Reduce motion**, **Better focus indicators** (press Tab to see it).
- **Colour vision**: pick a type and click **Apply**.

**Focus mode**
- Click **Scan page**, tick the distractions you want gone, and hide them.

**Element picker**
- Click **Select elements on the page**, click something annoying (a banner or a sidebar), and choose **Hide**.
- Try **Undo**, then hide it again and click **Save rule**. Reload the page: it stays hidden.

**Managing changes**
- **Saved** tab: switch a change off, edit it, or limit it to **This page**.
- **History** tab: undo and redo.
- **Disable temporarily**, then **Resume**.
- **Reset website** puts everything back.

## 4. What I'd love to know

Please send me:

1. **Broken sites**: the URL and what went wrong. A screenshot helps a lot.
2. **Confusing moments**: anything where you didn't know what to click or what happened.
3. **Your favourite feature**, and the one you'd never use.
4. **What you wish it did.**
5. Your Chrome version (`chrome://version`) if something didn't work.

## AI features (optional, advanced)

Typed requests ("make this calmer and easier to read"), "Describe your needs", the picker's "ask AI" box and the design-system rebuild all use Claude. They need a small local server and your own Anthropic API key, which is billed per request. If you want to try them, ask me for the setup steps. Everything in section 3 works without them.

## Privacy

- Without the AI features, nothing leaves your browser. Your preferences are stored locally in Chrome.
- When you do use AI, StyleLayer asks first and shows exactly what it would send. It never sends passwords, form contents, payment details or cookies.
- To uninstall: `chrome://extensions` → StyleLayer → **Remove**. That deletes all its data.

## Known limits

- It can't change Chrome's own pages (`chrome://…`) or the Web Store.
- Dark mode is a filter, so it looks best on light sites.
- Some sites restyle themselves with JavaScript and may fight back a little.
