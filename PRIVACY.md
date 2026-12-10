# StyleLayer privacy policy

_Last updated: 9 December 2026_

StyleLayer is a Chrome extension that changes how websites look in your own browser. This policy explains what it does with your data. The short version: **StyleLayer has no servers of its own, collects no analytics, and sells or shares nothing.**

## What stays in your browser

StyleLayer saves the following in Chrome's local extension storage (`chrome.storage.local`), on your computer only:

- the style changes you make and the sites or pages they apply to;
- your undo and redo history;
- your settings, including the AI backend address if you set one up.

This data never leaves your browser unless you use the optional AI features (below). Removing the extension deletes it, as does **Settings → Delete all saved data**.

## Website access

StyleLayer asks for access one site at a time, through Chrome's own permission prompt, and only when you choose **Enable on <site>**. On those sites it reads the page's structure and styles so it can restyle them. It does not read or store the values you type into forms. You can revoke access per site in StyleLayer's Settings or in Chrome.

## Optional AI features

Typed requests ("make this calmer"), "Describe your needs (AI)", the element picker's "Change appearance…" box and the design-system rebuild use Anthropic's Claude. They are **off unless you set them up**: they need a StyleLayer backend that you run yourself with your own Anthropic API key.

When you use them, and only after you agree in StyleLayer's consent dialog, the extension sends a short description of the current page to **your** backend, which forwards it to Anthropic. That description contains:

- the site's domain and page path (no query string or fragment);
- the page title and a few headings;
- a summary of the page's layout, colours and fonts;
- a list of notable elements, each with at most 60 characters of text;
- what you typed in your request.

It **never** contains passwords, payment details, anything typed into forms, cookies, browser storage, login tokens or the full text of the page. Email addresses and long numbers (such as card or phone numbers) are masked before sending. You can see the exact data before agreeing, and withdraw consent in Settings at any time.

Data sent to Anthropic is handled under Anthropic's own terms and privacy policy, under the account whose API key you configured.

## What StyleLayer never does

- No analytics, tracking, advertising or telemetry.
- No selling, renting or sharing of data with anyone.
- No use or transfer of data for purposes unrelated to restyling pages, and none for creditworthiness or lending.
- No remote code: the extension doesn't run code downloaded from the internet or produced by AI.

## Children

StyleLayer is not directed at children and collects no personal information from anyone.

## Changes

If this policy changes, the new version will be published at this address with a new date.

## Contact

Questions: CONTACT_EMAIL_HERE
