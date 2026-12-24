// Loaded only by the API integration test. The real upload route, Sharp,
// thresholds and write ordering still run, even under NODE_ENV=test.
import { imageChecks } from '../../backend/moderation.js';
import { checkFishViews } from '../../backend/fish-check.js';

imageChecks.classifyFish = views => checkFishViews(views, rgb => {
  if (rgb[0] > 200) throw new Error('Model unavailable');
  return {
    fish: rgb[1] > 150 ? 0.25 : 0.46, catch: 0.3, pike: 0.3, salmon: 0.3,
    lure: 0.36, fishing: 0.3, scenery: 0.3, person: 0.3, meal: 0.3,
    drawing: 0.3, screen: 0.3, animal: 0.3, object: 0.3, generic: 0.3
  };
});
imageChecks.classifySafety = async () => ({ Porn: 0, Hentai: 0, Sexy: 0 });
