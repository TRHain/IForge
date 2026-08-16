// Loads xterm.js from a CDN ESM build in the user's browser at runtime —
// same rationale as transformersClient.ts: this project's build tooling
// has no network access to `npm install` it, but the end user's browser
// does, and a terminal emulator is exactly the kind of UI-only dependency
// that's fine to fetch lazily instead of bundling.
const XTERM_JS = 'https://cdn.jsdelivr.net/npm/xterm@5.3.0/+esm';
const XTERM_CSS = 'https://cdn.jsdelivr.net/npm/xterm@5.3.0/css/xterm.css';

let cssInjected = false;
function injectCss() {
  if (cssInjected) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = XTERM_CSS;
  document.head.appendChild(link);
  cssInjected = true;
}

let modulePromise: Promise<any> | null = null;
export async function loadXterm() {
  injectCss();
  if (!modulePromise) {
    modulePromise = import(/* @vite-ignore */ XTERM_JS).catch((err) => {
      modulePromise = null;
      throw err;
    });
  }
  return modulePromise;
}
