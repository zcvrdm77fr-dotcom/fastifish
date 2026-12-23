import { loadDepth, loadInland } from './depth/query.js';
import { depth } from './depth/settings.js';

export { loadInland };

export async function loadMarine(bounds, signal) {
  const result = await loadDepth(bounds, signal);
  signal.throwIfAborted();
  depth.lastDiag = result.diag;
  window.__fastFishingDepthDiagnostics = result.diag;
  if (result.failed) throw new Error('Marine depth unavailable');
  return {
    items: result.items,
    partial: Boolean(result.diag.emodnetProfilesFailed || (!result.diag.fallbackReason && result.diag.wfsErrors.length))
  };
}

window.FastFishingDepthDiagnostics = () => depth.lastDiag;
