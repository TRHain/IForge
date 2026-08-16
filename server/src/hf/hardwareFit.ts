import type { HostStats } from '../util/hostStats.js';
import type { ModelSummary } from './huggingface.js';

export type HardwareFit = 'excellent' | 'good' | 'quantization_needed' | 'cloud_recommended' | 'not_recommended';

export interface HardwareFitResult {
  fit: HardwareFit;
  label: string;
  reason: string;
}

/**
 * Classifies a model against the host's *actually detected* resources.
 * Never silently assumes hardware the user hasn't confirmed — GPU/VRAM
 * numbers come straight from getHostStats(), which only reports what it
 * could really detect (nvidia-smi / Apple Silicon heuristic / none).
 */
export function classifyHardwareFit(model: ModelSummary, host: HostStats): HardwareFitResult {
  const freeRamGB = host.memory.freeBytes / 1e9;
  const freeDiskGB = (host.disk.freeBytes ?? 0) / 1e9;
  const hasGpu = host.gpu.detected;
  const vramGB = host.gpu.vramBytes ? host.gpu.vramBytes / 1e9 : null;

  if (host.disk.freeBytes !== null && model.diskGB > freeDiskGB) {
    return { fit: 'not_recommended', label: 'Not Recommended', reason: `Needs ~${model.diskGB}GB disk but only ~${freeDiskGB.toFixed(1)}GB is free.` };
  }

  if (hasGpu && vramGB !== null) {
    if (model.vramGB <= vramGB * 0.7) return { fit: 'excellent', label: 'Excellent Fit', reason: `Fits comfortably in ~${vramGB.toFixed(0)}GB VRAM.` };
    if (model.vramGB <= vramGB) return { fit: 'good', label: 'Good Fit', reason: `Fits in available VRAM with little headroom.` };
    if (model.vramGB <= vramGB * 2) return { fit: 'quantization_needed', label: 'Possible With Quantization', reason: `A 4-bit quantized build should fit in ~${vramGB.toFixed(0)}GB VRAM.` };
    return { fit: 'cloud_recommended', label: 'Cloud Recommended', reason: `Needs ~${model.vramGB}GB VRAM — well beyond this machine's ~${vramGB.toFixed(0)}GB.` };
  }

  // Apple Silicon: unified memory, no separate VRAM figure — compare against RAM instead.
  if (hasGpu && vramGB === null) {
    if (model.ramGB <= freeRamGB * 0.5) return { fit: 'excellent', label: 'Excellent Fit', reason: 'Comfortably fits in unified memory.' };
    if (model.ramGB <= freeRamGB * 0.8) return { fit: 'good', label: 'Good Fit', reason: 'Fits in unified memory with modest headroom.' };
    if (model.ramGB <= freeRamGB * 1.5) return { fit: 'quantization_needed', label: 'Possible With Quantization', reason: 'A quantized build should fit comfortably.' };
    return { fit: 'cloud_recommended', label: 'Cloud Recommended', reason: `Needs ~${model.ramGB}GB — more than this machine's ~${freeRamGB.toFixed(0)}GB free memory.` };
  }

  // CPU-only.
  if (model.ramGB <= freeRamGB * 0.4) return { fit: 'good', label: 'Good Fit', reason: 'Runs on CPU, though generation will be slower than on a GPU.' };
  if (model.ramGB <= freeRamGB * 0.8) return { fit: 'quantization_needed', label: 'Possible With Quantization', reason: 'A quantized build is recommended for CPU-only inference.' };
  return { fit: 'cloud_recommended', label: 'Cloud Recommended', reason: `No GPU detected and ~${model.ramGB}GB RAM needed — consider a cloud GPU or a smaller model.` };
}
