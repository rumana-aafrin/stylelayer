import { useState } from "react";
import type { PageContext } from "../types";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";

/**
 * Explicit, informed consent before any page data leaves the browser.
 * Shows the exact summary that would be sent for the current page.
 */
export function ConsentDialog({ backendUrl, loadPreview, onAllow, onCancel }: { backendUrl: string; loadPreview: () => Promise<PageContext>; onAllow: () => void; onCancel: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  return (
    <Card role="dialog" aria-modal="true" aria-labelledby="consent-title" className="space-y-3 p-4">
      <p id="consent-title" className="text-sm font-semibold">
        Allow StyleLayer to use AI on websites?
      </p>
      <div className="space-y-1.5 text-xs leading-5 text-ink-2">
        <p>When you apply an AI change, StyleLayer sends a short summary of the page to your backend at <code>{backendUrl}</code>, which forwards it to Anthropic's Claude API.</p>
        <p>
          <strong>Sent:</strong> page address (without query string), title, headings, element names and classes, base colours and fonts, and short redacted text samples.
        </p>
        <p>
          <strong>Never sent:</strong> anything you type into forms, passwords, payment details, cookies, or the full page text.
        </p>
      </div>
      <button type="button" className="text-xs text-accent-ink underline" onClick={() => void loadPreview().then((p) => setPreview(JSON.stringify(p, null, 2)))}>
        Show exactly what would be sent for this page
      </button>
      {preview && <pre className="max-h-48 overflow-auto rounded-lg bg-canvas p-2 text-[10px] leading-4">{preview}</pre>}
      <div className="flex gap-2">
        <Button variant="primary" size="sm" onClick={onAllow}>
          Allow and continue
        </Button>
        <Button size="sm" onClick={onCancel}>
          Not now
        </Button>
      </div>
      <p className="text-[11px] text-ink-3">You can withdraw this any time in Settings → Privacy. Presets work without it.</p>
    </Card>
  );
}
