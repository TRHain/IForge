import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const HF_API = 'https://huggingface.co/api';
const currentDir = path.dirname(fileURLToPath(import.meta.url));

export interface ModelSummary {
  id: string;
  publisher: string;
  category: string;
  params: string;
  architecture: string;
  license: string;
  contextWindow: number | null;
  diskGB: number;
  ramGB: number;
  vramGB: number;
  quantizations: string[];
  capabilities: string[];
  limitations: string[];
  hardware: string[];
  source: 'live' | 'cached-catalog';
  hfUrl: string;
  downloads?: number;
  likes?: number;
}

interface HuggingFaceModelResponse {
  id: string;
  tags?: string[];
  pipeline_tag?: string;
  cardData?: { license?: string };
  config?: { model_type?: string; max_position_embeddings?: number };
  siblings?: Array<{ size?: number }>;
  downloads?: number;
  likes?: number;
}

const CATEGORY_TAGS: Record<string, string[]> = {
  'edge-model': ['edge'],
  'small-language-model': ['text-generation'],
  'large-language-model': ['text-generation'],
  'vision-model': ['image-classification', 'object-detection'],
  'multimodal-model': ['image-text-to-text', 'visual-question-answering'],
  'speech-model': ['automatic-speech-recognition', 'text-to-speech'],
  'embedding-model': ['feature-extraction', 'sentence-similarity'],
  reranker: ['text-classification'],
  'image-generation-model': ['text-to-image'],
  'coding-model': ['text-generation'],
  'classification-model': ['text-classification'],
  'reasoning-model': ['text-generation'],
};

function loadFallbackCatalog(): { models: any[] } {
  const p = path.resolve(currentDir, '../../data/model-catalog-fallback.json');
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function fallbackToSummary(m: any): ModelSummary {
  return {
    id: m.id, publisher: m.publisher, category: m.category, params: m.params, architecture: m.architecture,
    license: m.license, contextWindow: m.contextWindow, diskGB: m.diskGB, ramGB: m.ramGB, vramGB: m.vramGB,
    quantizations: m.quantizations, capabilities: m.capabilities, limitations: m.limitations, hardware: m.hardware,
    source: 'cached-catalog', hfUrl: `https://huggingface.co/${m.id}`,
  };
}

function estimateParams(id: string, tags: string[] = []): string {
  const haystack = `${id} ${tags.join(' ')}`;
  const m = haystack.match(/(\d+(?:\.\d+)?)\s*[Bb](?![a-zA-Z])/);
  if (m) return `${m[1]}B`;
  const mM = haystack.match(/(\d+(?:\.\d+)?)\s*[Mm](?![a-zA-Z])/);
  if (mM) return `${mM[1]}M`;
  return 'Unknown';
}

function paramsToCount(params: string): number | null {
  const m = params.match(/^(\d+(?:\.\d+)?)([BM])$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return m[2] === 'B' ? n * 1e9 : n * 1e6;
}

function estimateDiskGB(paramCount: number | null, dtypeBytes = 2): number {
  if (!paramCount) return 0;
  return Math.round(((paramCount * dtypeBytes) / 1e9) * 10) / 10;
}

function categoryFromPipelineTag(pipelineTag: string | undefined): string {
  if (!pipelineTag) return 'large-language-model';
  for (const [cat, tags] of Object.entries(CATEGORY_TAGS)) {
    if (tags.includes(pipelineTag)) return cat;
  }
  return 'large-language-model';
}

/**
 * Search Hugging Face Hub for models. Falls back to the bundled curated
 * catalog if the live API is unreachable (e.g. no network egress) so the
 * Model Library always renders something useful — results are clearly
 * tagged `source: 'cached-catalog'` in that case, never presented as live.
 */
export async function searchModels(opts: { query?: string; category?: string; limit?: number }): Promise<{ models: ModelSummary[]; source: 'live' | 'cached-catalog' }> {
  const limit = opts.limit ?? 30;
  try {
    const params = new URLSearchParams();
    if (opts.query) params.set('search', opts.query);
    if (opts.category && CATEGORY_TAGS[opts.category]) params.set('pipeline_tag', CATEGORY_TAGS[opts.category][0]);
    params.set('limit', String(limit));
    params.set('full', 'true');
    params.set('sort', 'downloads');
    params.set('direction', '-1');

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (config.huggingFaceToken) headers.Authorization = `Bearer ${config.huggingFaceToken}`;

    const resp = await fetch(`${HF_API}/models?${params.toString()}`, { headers, signal: AbortSignal.timeout(8000) });
    if (!resp.ok) throw new Error(`HF API responded ${resp.status}`);
    const data = (await resp.json()) as any[];

    const models: ModelSummary[] = data.map((m) => {
      const params = estimateParams(m.id, m.tags ?? []);
      const paramCount = paramsToCount(params);
      const license = (m.tags ?? []).find((t: string) => t.startsWith('license:'))?.replace('license:', '') ?? m.cardData?.license ?? 'unknown';
      return {
        id: m.id,
        publisher: m.id.includes('/') ? m.id.split('/')[0] : 'community',
        category: categoryFromPipelineTag(m.pipeline_tag),
        params,
        architecture: (m.tags ?? []).find((t: string) => t.startsWith('arch:'))?.replace('arch:', '') ?? m.config?.model_type ?? 'unknown',
        license,
        contextWindow: m.config?.max_position_embeddings ?? null,
        diskGB: estimateDiskGB(paramCount),
        ramGB: paramCount ? Math.ceil((estimateDiskGB(paramCount) * 1.3)) : 0,
        vramGB: paramCount ? Math.ceil((estimateDiskGB(paramCount) * 0.9)) : 0,
        quantizations: ['fp16', 'q4_k_m', 'q8_0'],
        capabilities: [m.pipeline_tag ?? 'general'].filter(Boolean),
        limitations: ['Requirements are estimated from model metadata — verify before large downloads.'],
        hardware: ['cpu', 'nvidia-gpu', 'apple-silicon'],
        source: 'live',
        hfUrl: `https://huggingface.co/${m.id}`,
        downloads: m.downloads,
        likes: m.likes,
      };
    });
    return { models, source: 'live' };
  } catch {
    const catalog = loadFallbackCatalog();
    let models = catalog.models.map(fallbackToSummary);
    if (opts.category) models = models.filter((m) => m.category === opts.category);
    if (opts.query) {
      const q = opts.query.toLowerCase();
      models = models.filter((m) => m.id.toLowerCase().includes(q) || m.publisher.toLowerCase().includes(q) || m.architecture.toLowerCase().includes(q));
    }
    return { models: models.slice(0, limit), source: 'cached-catalog' };
  }
}

export async function getModelDetails(repoId: string): Promise<ModelSummary | null> {
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (config.huggingFaceToken) headers.Authorization = `Bearer ${config.huggingFaceToken}`;
    const resp = await fetch(`${HF_API}/models/${repoId}?blobs=true`, { headers, signal: AbortSignal.timeout(8000) });
    if (!resp.ok) throw new Error(`HF API responded ${resp.status}`);
    const m = (await resp.json()) as HuggingFaceModelResponse;

    const totalBytes = (m.siblings ?? []).reduce((sum: number, s: any) => sum + (s.size ?? 0), 0);
    const diskGB = totalBytes ? Math.round((totalBytes / 1e9) * 10) / 10 : estimateDiskGB(paramsToCount(estimateParams(m.id, m.tags ?? [])));
    const params = estimateParams(m.id, m.tags ?? []);
    const license = (m.tags ?? []).find((t: string) => t.startsWith('license:'))?.replace('license:', '') ?? m.cardData?.license ?? 'unknown';

    return {
      id: m.id,
      publisher: m.id.includes('/') ? m.id.split('/')[0] : 'community',
      category: categoryFromPipelineTag(m.pipeline_tag),
      params,
      architecture: m.config?.model_type ?? 'unknown',
      license,
      contextWindow: m.config?.max_position_embeddings ?? null,
      diskGB,
      ramGB: Math.ceil(diskGB * 1.3),
      vramGB: Math.ceil(diskGB * 0.9),
      quantizations: ['fp16', 'q4_k_m', 'q8_0'],
      capabilities: [m.pipeline_tag ?? 'general'].filter(Boolean),
      limitations: ['Requirements are estimated from model metadata — verify before large downloads.'],
      hardware: ['cpu', 'nvidia-gpu', 'apple-silicon'],
      source: 'live',
      hfUrl: `https://huggingface.co/${m.id}`,
      downloads: m.downloads,
      likes: m.likes,
    };
  } catch {
    const catalog = loadFallbackCatalog();
    const found = catalog.models.find((mm: any) => mm.id === repoId);
    return found ? fallbackToSummary(found) : null;
  }
}
