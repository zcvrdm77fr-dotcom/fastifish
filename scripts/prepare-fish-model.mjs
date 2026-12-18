// Download only at build time. Keep weights and derived text vectors out of Git and public assets.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { InferenceSession, Tensor, env } from 'onnxruntime-web';

const folder = new URL('../node_modules/.cache/fastfishing/', import.meta.url);
const base = 'https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/resolve/9463a9c508a344c837ffefe9d724f3827bf2dc79/';
await mkdir(folder, { recursive: true });

async function asset(remote, name, sha256) {
  const file = new URL(name, folder);
  const valid = bytes => createHash('sha256').update(bytes).digest('hex') === sha256;
  const cached = await readFile(file).catch(() => null);
  if (cached && valid(cached)) return cached;
  const response = await fetch(base + remote, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(name + ' HTTP ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!valid(bytes)) throw new Error('Invalid checksum for ' + name);
  await writeFile(file, bytes);
  return bytes;
}

const model = await asset('onnx/model_quantized.onnx', 'model.onnx',
  '10921310ddef06557ec1598d1260470a0a4db53f70ffe0deb60b946dcad6d27a');
const tokenizer = await asset('tokenizer.json', 'tokenizer.json',
  '6d9109cc838977f3ca94a379eec36aecc7c807e1785cd729660ca2fc0171fb35');

const prompts = {
  catch: ['a photo of a fisherman holding up a freshly caught fish', 'a photo of a person showing a large fish they caught', 'a close up photo of a real fish held in a hand'],
  fish: ['a photo of a whole fresh fish with fins and scales', 'a photo of a freshly caught fish on the ground', 'a photo of a real freshwater fish', 'a photo of several freshly caught fish'],
  pike: ['a photo of a freshly caught northern pike fish', 'a photo of a freshly caught zander fish', 'a photo of a freshly caught european perch fish'],
  salmon: ['a photo of a freshly caught trout fish', 'a photo of a freshly caught salmon fish', 'a photo of a freshly caught carp fish'],
  lure: ['a photo of a fishing lure with hooks', 'a photo of an artificial fish bait', 'a photo of fishing tackle and lures'],
  fishing: ['a photo of a person fishing with a rod', 'a photo of a fishing rod and reel', 'a photo of an angler standing by the water'],
  scenery: ['a landscape photo of a lake', 'a photo of a boat on the water', 'a photo of the sea and sky'],
  person: ['a selfie photo', 'a portrait of a person', 'a photo of people'],
  meal: ['a photo of cooked fish on a plate', 'a photo of food', 'a photo of a salmon fillet'],
  drawing: ['a cartoon fish', 'a drawing of a fish', 'a funny fish meme with text', 'a fish logo'],
  screen: ['a screenshot', 'a photo of text', 'a poster with writing'],
  animal: ['a photo of a dog', 'a photo of a pet cat', 'a photo of an animal'],
  object: ['a photo of a random object', 'a photo of a car', 'a photo of a room'],
  generic: ['a photo', 'an image of something', 'a blank image'],
};

// These fixed lowercase phrases use whole-word CLIP tokens, except for "zander".
// Never tokenize user data. Fail the build if a new word needs a different split.
const vocab = JSON.parse(tokenizer).model.vocab;
function encode(phrase) {
  const ids = phrase.split(' ').flatMap(word => word === 'zander'
    ? [vocab.z, vocab['ander</w>']] : [vocab[word + '</w>']]);
  if (!ids.every(Number.isInteger)) throw new Error('Unsupported prompt ' + phrase);
  return [49406, ...ids, 49407];
}
const rows = Object.values(prompts).flat().map(encode);
const width = Math.max(...rows.map(row => row.length));
function batch(value) {
  const data = rows.flatMap(row => Array.from({ length: width }, (_, i) => BigInt(value(row, i))));
  return new Tensor('int64', BigInt64Array.from(data), [rows.length, width]);
}

env.wasm.numThreads = 1;
const session = await InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'basic' });
const result = await session.run({
  input_ids: batch((row, i) => row[i] ?? 49407),
  attention_mask: batch((row, i) => i < row.length ? 1 : 0),
  pixel_values: new Tensor('float32', new Float32Array(3 * 224 * 224), [1, 3, 224, 224])
});
const vectors = {};
let offset = 0;
for (const [label, phrases] of Object.entries(prompts)) {
  const sum = new Float32Array(512);
  for (let n = 0; n < phrases.length; n++) {
    for (let i = 0; i < sum.length; i++) sum[i] += result.text_embeds.data[offset++];
  }
  const length = Math.hypot(...sum);
  if (!Number.isFinite(length) || !length) throw new Error('Invalid text vector for ' + label);
  vectors[label] = Array.from(sum, x => x / length);
}
await writeFile(new URL('labels.json', folder), JSON.stringify(vectors));
await session.release();
console.log('TinyCLIP ready for offline image moderation.');
