// Run the two models in separate, short-lived processes so their heaps never overlap.
// Neither model receives the original image, EXIF data, user ID or caption.
import { readFile } from 'node:fs/promises';
import { checkFishViews } from './fish-check.js';

async function classifyFish(views) {
  const { InferenceSession, Tensor, env } = await import('onnxruntime-web');
  const folder = new URL('../node_modules/.cache/fastfishing/', import.meta.url);
  const labels = JSON.parse(await readFile(new URL('labels.json', folder), 'utf8'));
  const model = await readFile(new URL('model.onnx', folder));
  env.wasm.numThreads = 1;
  const session = await InferenceSession.create(model, {
    executionProviders: ['wasm'], graphOptimizationLevel: 'basic', enableCpuMemArena: false
  });

  try {
    return await checkFishViews(views, rgb => scoreView(rgb, session, Tensor, labels));
  } finally {
    await session.release();
  }
}

async function scoreView(rgb, session, Tensor, labels) {
  const mean = [0.48145466, 0.4578275, 0.40821073];
  const std = [0.26862954, 0.26130258, 0.27577711];
  const area = 224 * 224;
  const pixels = new Float32Array(3 * area);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < area; i++) {
      pixels[c * area + i] = (rgb[3 * i + c] / 255 - mean[c]) / std[c];
    }
  }

  // The combined TinyCLIP graph requires a text input. Use an empty sequence.
  // Compare the image only with the fixed text vectors generated at build time.
  const output = await session.run({
    input_ids: new Tensor('int64', BigInt64Array.of(49406n, 49407n), [1, 2]),
    attention_mask: new Tensor('int64', BigInt64Array.of(1n, 1n), [1, 2]),
    pixel_values: new Tensor('float32', pixels, [1, 3, 224, 224])
  });
  const image = output.image_embeds.data;
  const norm = Math.hypot(...image);
  const scores = {};
  for (const [label, vector] of Object.entries(labels)) {
    if (vector.length !== image.length) throw new Error('Invalid label vector');
    scores[label] = vector.reduce((sum, value, i) => sum + value * image[i], 0) / norm;
  }
  return scores;
}

async function classifySafety(rgb) {
  const tf = await import('@tensorflow/tfjs');
  const wasm = await import('@tensorflow/tfjs-backend-wasm');
  wasm.setThreadsCount(1);
  if (!await tf.setBackend('wasm')) throw new Error('Safety model backend unavailable');
  const nsfwjs = await import('nsfwjs');
  const model = await nsfwjs.load('MobileNetV2');
  const tensor = tf.tensor3d(new Uint8Array(rgb), [224, 224, 3], 'int32');
  try {
    const predictions = await model.classify(tensor);
    return Object.fromEntries(predictions.map(p => [p.className, p.probability]));
  } finally {
    tensor.dispose();
  }
}

process.once('message', async input => {
  const fish = process.argv[2] === 'fish';
  const views = fish ? input : [input];
  if (!Array.isArray(views) || views.length !== (fish ? 3 : 1) ||
      !views.every(rgb => Buffer.isBuffer(rgb) && rgb.length === 224 * 224 * 3)) {
    throw new Error('Invalid RGB data');
  }
  const result = fish ? await classifyFish(views) : await classifySafety(input);
  process.send(result, () => process.disconnect());
});
