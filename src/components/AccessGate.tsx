import { Button } from "./ui/Button";
import { Card } from "./ui/Card";

/** Shown when StyleLayer can't (or may not yet) work on the current tab. */
export function AccessGate({ kind, domain, onRequest }: { kind: "unsupported" | "hidden" | "request"; domain: string | null; onRequest: () => void }) {
  return (
    <div className="p-4">
      <Card className="space-y-3 p-5 text-center">
        {kind === "unsupported" && (
          <>
            <p className="text-sm font-semibold">This page can't be personalised</p>
            <p className="text-xs leading-5 text-ink-3">Chrome doesn't let extensions change browser pages, the Web Store or local files. Open a regular website to begin.</p>
          </>
        )}
        {kind === "hidden" && (
          <>
            <p className="text-sm font-semibold">Click the StyleLayer icon to use it here</p>
            <p className="text-xs leading-5 text-ink-3">
              StyleLayer can only see the tab you point it at. Click the toolbar icon (or press Alt+L) on this tab and it will show up here.
            </p>
          </>
        )}
        {kind === "request" && domain && (
          <>
            <p className="text-sm font-semibold">Enable StyleLayer on {domain}?</p>
            <p className="text-xs leading-5 text-ink-3">
              Chrome will ask you to allow access to <strong>{domain}</strong> only. StyleLayer needs it to restyle the site and to re-apply your preferences when you come back. You can remove access at any time.
            </p>
            <Button variant="primary" className="w-full" onClick={onRequest}>
              Enable on {domain}
            </Button>
          </>
        )}
      </Card>
    </div>
  );
}
