// Loads @xenova/transformers directly from a CDN ESM build at runtime, in
// the *user's own browser* — this has nothing to do with npm/node_modules,
// so it works even though this project's own network-restricted build
// environment can't install packages. It gives the AI Fundamentals Lab a
// genuinely real, in-browser tokenizer and embedding model (WASM-backed),
// no server round-trip and no API key required.
//
// If the CDN is unreachable (offline demo, restricted network on the
// *user's* machine too), every export below throws, and calling components
// clearly show "couldn't load the in-browser model" instead of silently
// faking results.

const CDN_URL = 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/+esm';

let modulePromise: Promise<any> | null = null;
function loadModule(): Promise<any> {
  if (!modulePromise) {
    modulePromise = import(/* @vite-ignore */ CDN_URL).catch((err) => {
      modulePromise = null;
      throw err;
    });
  }
  return modulePromise;
}

const tokenizerCache = new Map<string, Promise<any>>();
export async function getTokenizer(modelId = 'Xenova/gpt2') {
  if (!tokenizerCache.has(modelId)) {
    tokenizerCache.set(modelId, loadModule().then((mod) => mod.AutoTokenizer.from_pretrained(modelId)));
  }
  return tokenizerCache.get(modelId)!;
}

let embedderPromise: Promise<any> | null = null;
export async function getEmbedder() {
  if (!embedderPromise) {
    embedderPromise = loadModule().then((mod) => mod.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2'));
  }
  return embedderPromise;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
