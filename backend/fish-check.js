// Cosine similarities, not probabilities. Only the full frame or a single
// independently convincing view can pass. Never mix scores across views.
const fishLabels = ['fish', 'pike', 'salmon'];
const alternatives = ['lure', 'scenery', 'meal', 'drawing', 'screen', 'animal', 'object', 'generic'];
const labels = ['catch', 'fishing', 'person', ...fishLabels, ...alternatives];

function strongest(scores, group) {
  return Math.max(...group.map(label => scores[label]));
}

export function isFishPhoto(scores) {
  for (const label of labels) {
    if (!Number.isFinite(scores?.[label]) || Math.abs(scores[label]) > 1) {
      throw new Error('Invalid image classification');
    }
  }
  const fish = Math.max(scores.catch, strongest(scores, fishLabels));
  const other = Math.max(scores.fishing, scores.person, strongest(scores, alternatives));
  return fish >= 0.39 && fish - other >= 0.015;
}

export async function checkFishViews([whole, ...details], predict) {
  const full = await predict(whole);
  if (isFishPhoto(full)) return true;

  // A portrait or fishing scene can compete with the held-catch prompt.
  // This weaker signal only permits a second look, never acceptance.
  if (full.catch < 0.34 || full.catch < full.fishing - 0.015 ||
      full.catch < full.person - 0.04 || full.catch - strongest(full, alternatives) < 0.01) {
    return false;
  }

  for (const detail of details) {
    const scores = await predict(detail);
    if (!isFishPhoto(scores)) continue;
    // The pose alone can also match someone showing a lure. Require a
    // separate match to fish anatomy or species in the same detail.
    const fish = strongest(scores, fishLabels);
    if (fish >= 0.38 && fish - strongest(scores, alternatives) >= 0.015) return true;
  }
  return false;
}
