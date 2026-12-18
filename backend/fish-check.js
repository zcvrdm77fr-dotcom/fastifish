// Cosine similarities, not probabilities. A fish must be both a strong match
// and clearly better than the closest alternative (including lures and meals).
const fishLabels = ['catch', 'fish', 'pike', 'salmon'];
const otherLabels = ['lure', 'fishing', 'scenery', 'person', 'meal', 'drawing', 'screen', 'animal', 'object', 'generic'];

export function isFishPhoto(scores) {
  for (const label of [...fishLabels, ...otherLabels]) {
    if (!Number.isFinite(scores?.[label]) || Math.abs(scores[label]) > 1) {
      throw new Error('Invalid image classification');
    }
  }
  const fish = Math.max(...fishLabels.map(label => scores[label]));
  const other = Math.max(...otherLabels.map(label => scores[label]));
  return fish >= 0.39 && fish - other >= 0.015;
}
