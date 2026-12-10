/** Styles for the in-page picker UI. Lives inside a closed shadow root, so it can't leak into or be styled by the site. */
export const PICKER_CSS = `
:host { all: initial; }
.box { position: fixed; pointer-events: none; z-index: 2147483646; border: 2px solid #7c3aed; background: rgba(124,58,237,.08); border-radius: 3px; transition: all 60ms ease-out; }
.tag { position: fixed; z-index: 2147483646; pointer-events: none; font: 600 11px/1 ui-sans-serif, system-ui, sans-serif; color: #fff; background: #7c3aed; padding: 4px 6px; border-radius: 4px; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); z-index: 2147483647; font: 13px/1.3 ui-sans-serif, system-ui, sans-serif; color: #fafafa; background: #18181b; border: 1px solid #3f3f46; padding: 8px 12px; border-radius: 10px; box-shadow: 0 8px 24px rgba(0,0,0,.3); display: flex; gap: 10px; align-items: center; }
.menu { position: fixed; z-index: 2147483647; width: 260px; font: 13px/1.35 ui-sans-serif, system-ui, sans-serif; color: #18181b; background: #fff; border: 1px solid #e4e4e7; border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,.18); padding: 8px; }
.menu h3 { margin: 2px 4px 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: #71717a; }
.sel { margin: 0 4px 8px; font: 11px ui-monospace, monospace; color: #52525b; word-break: break-all; }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
button { font: inherit; cursor: pointer; border: 1px solid #e4e4e7; background: #fafafa; color: #18181b; border-radius: 8px; padding: 6px 8px; text-align: left; }
button:hover { background: #f4f4f5; border-color: #d4d4d8; }
button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid #7c3aed; outline-offset: 1px; }
button.primary { background: #18181b; color: #fff; border-color: #18181b; text-align: center; }
button.primary:hover { background: #27272a; }
button.ghost { background: transparent; border-color: transparent; color: #a1a1aa; }
.row { display: flex; gap: 4px; margin-top: 6px; }
.row > * { flex: 1; }
input, select { font: inherit; border: 1px solid #e4e4e7; border-radius: 8px; padding: 6px 8px; min-width: 0; }
.staged { margin: 8px 4px 0; font-size: 12px; color: #52525b; }
.status { margin: 6px 4px 0; font-size: 12px; color: #6d28d9; }
.status.err { color: #b91c1c; }
kbd { font: 11px ui-monospace, monospace; background: #27272a; border: 1px solid #3f3f46; border-radius: 4px; padding: 1px 4px; }
`;
