import { useState, type KeyboardEvent } from "react";
import { ScopePicker, type ScopeChoice } from "./ScopePicker";
import { Button } from "./ui/Button";
import { Spinner } from "./ui/Spinner";

const EXAMPLES = [
  "Give this a minimalist Scandinavian aesthetic",
  "Make it easier to read for someone with ADHD",
  "Change the entire colour palette to blue",
  "Make this look like a modern SaaS app",
];

interface Props {
  busy: boolean;
  scope: ScopeChoice;
  onScope: (s: ScopeChoice) => void;
  onSubmit: (prompt: string) => Promise<boolean>;
  /** False when no StyleLayer backend answers: AI requests can't work yet. */
  aiAvailable: boolean;
  onSetUpAi: () => void;
}

export function Composer({ busy, scope, onScope, onSubmit, aiAvailable, onSetUpAi }: Props) {
  const [prompt, setPrompt] = useState("");
  const canSubmit = prompt.trim().length >= 3 && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    if (await onSubmit(prompt.trim())) setPrompt("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="space-y-3">
      <h2 className="text-[15px] font-semibold tracking-tight">How would you like to change this website?</h2>
      <div className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)] focus-within:border-ink-3">
        <label htmlFor="sl-prompt" className="sr-only">
          Describe your ideal browsing experience
        </label>
        <textarea
          id="sl-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          maxLength={2000}
          placeholder="Describe your ideal browsing experience..."
          className="block w-full resize-none rounded-t-xl bg-transparent px-3 pt-3 text-sm leading-6 text-ink placeholder:text-ink-3 focus:outline-none"
        />
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <ScopePicker value={scope} onChange={onScope} />
          <Button variant="primary" size="sm" className="h-8 px-3" disabled={!canSubmit} onClick={() => void submit()}>
            {busy ? <Spinner /> : null}
            Apply changes
          </Button>
        </div>
      </div>
      {!aiAvailable && (
        <div role="note" className="rounded-lg border border-line bg-subtle px-3 py-2 text-[12px] leading-5 text-ink-2">
          <p>
            <span className="font-medium text-ink">AI isn't set up.</span> Typed requests need a StyleLayer backend with your own Anthropic API key. Everything under
            Quick actions works without it.
          </p>
          <button type="button" onClick={onSetUpAi} className="mt-1 text-[12px] font-medium text-ink underline underline-offset-2 hover:text-ink-2">
            Set up AI
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setPrompt(ex)}
            className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-ink-2 hover:border-line-strong hover:text-ink"
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}
