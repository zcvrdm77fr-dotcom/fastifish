// These three files live only in this site's private browser storage.
// A new release must get explicit permission before downloading new weights.
export const models = {
  qwen: {
    title: 'Qwen3 1.7B',
    directory: 'kalakaveri-qwen3-1.7b-q4km-v1',
    bytes: 1107409472,
    url: 'https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/bd59ef4c1c7af8b7ade0d473f3ab0d48b9f1d338/Qwen3-1.7B-Q4_K_M.gguf',
    sha256: 'b139949c5bd74937ad8ed8c8cf3d9ffb1e99c866c823204dc42c0d91fa181897'
  },
  gemma: {
    title: 'Gemma 4 E2B',
    directory: 'kalakaveri-gemma4-e2b-v1',
    bytes: 2536786016,
    url: 'https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/resolve/0314792d7f1f7e229411f620751375812bb9faf2/gemma-4-E2B-it-Q3_K_M.gguf',
    blockHash: 'SFsAKJwscCxOSR92hq4eSO1RuZWGqWg6opyoImRG/jI='
  }
};
export const engineBytes = 195370;
const standard = {
  file: 'engine.wasm',
  url: 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/wasm/wllama.wasm',
  size: 10126184,
  integrity: 'fTPrE/yOX/LDzbbPAhl2pgdbnUrPuFEgZEmRPZy4MxPKCJjQ+m+0LGQr5KqXUe1z'
};
const compatible = {
  file: 'engine-mobile.wasm',
  url: 'https://cdn.jsdelivr.net/npm/@wllama/wllama-compat@4.1.0/wasm/wllama.wasm',
  size: 16841276,
  integrity: '8QpGjv+t1/gqcx8M2pm2QIAgFgKrqqQsz0hGPy35Ej+xsA3XZ43ENPpHk0gaBxKP'
};

// Match Wllama 4.1's build selection in the window and the worker. The
// standard build needs relaxed SIMD, and outside Firefox it needs JSPI too.
export function runtime(wasm = globalThis.WebAssembly, ua = navigator.userAgent) {
  if (!wasm?.Suspending && !/Firefox\//.test(ua)) return compatible;
  // Validate a tiny module with i8x16.relaxed_swizzle without running it.
  const relaxed = wasm?.validate(new Uint8Array([
    0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,15,
    1,13,0,65,0,253,15,65,0,253,15,253,128,2,11
  ]));
  return relaxed ? standard : compatible;
}

// WebKit can expose Cache Storage without the file system API. Store only
// model assets, never prompts, under a versioned cache separate from the PWA.
export const cachePath = name => '/__kalakaveri/' + name;
export async function modelStorage(id, create = false) {
  const name = models[id].directory;
  if (globalThis.caches && await caches.has(name).catch(() => false))
    return { cache: await caches.open(name) };
  if (navigator.storage?.getDirectory && globalThis.FileSystemFileHandle) {
    const root = await navigator.storage.getDirectory().catch(() => null);
    if (root) return { dir: await root.getDirectoryHandle(name, {create}) };
  }
  if (create && globalThis.caches) return { cache: await caches.open(name) };
  throw Error('storage');
}

export async function modelState(id) {
  const build = runtime();
  const assets = [['model.gguf', models[id].bytes], ['engine.js', engineBytes], [build.file, build.size]];
  const total = models[id].bytes + engineBytes + build.size;
  try {
    const {dir, cache} = await modelStorage(id);
    let missing = total;
    for (const [file, size] of assets) {
      if (dir) {
        const handle = await dir.getFileHandle(file).catch(() => null);
        if (handle && (await handle.getFile()).size === size) missing -= size;
      } else {
        const marker = await cache.match(cachePath(file + '.size'));
        if (marker && Number(await marker.text()) === size) missing -= size;
      }
    }
    return {exists: true, missing};
  } catch {
    return {exists: false, missing: total};
  }
}

export function canInstall() {
  return Boolean(
    globalThis.Worker && globalThis.isSecureContext && globalThis.WebAssembly &&
    (globalThis.caches || (navigator.storage?.getDirectory && globalThis.FileSystemFileHandle)) &&
    crypto.subtle && (!navigator.deviceMemory || navigator.deviceMemory >= 4)
  );
}

export async function removeModel(id = 'qwen') {
  const name = models[id].directory;
  if (globalThis.caches) await caches.delete(name);
  if (!navigator.storage?.getDirectory) return;
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(name, {recursive:true});
  } catch (error) {
    if (error.name !== 'NotFoundError') throw error;
  }
}

// Keep the last exchange small enough for a phone-sized context window.
const clean = (value) =>
  String(value || '')
    .replace(/[<>]/g, ' ')
    .trim();
export function conversation(question, grounding, history = []) {
  const turns = history
    .slice(-2)
    .map(
      (turn) =>
        'Kysyjä: ' + clean(turn.question).slice(0, 160) + '\nOpas: ' + clean(turn.answer).slice(0, 240)
    );
  if (grounding) turns.push('Kalastusoppaan vinkki: ' + clean(grounding).slice(0, 400));
  turns.push('Kysymys: ' + clean(question).slice(0, 800));
  return turns.join('\n\n');
}

export function checkedAnswer(result) {
  const text = result?.replace(/^\s*<think>[\s\S]*?<\/think>/i, '').trim().replace(/\*\*/g, '');
  if (
    !text ||
    text.length > 1400 ||
    /OHITA|^SKIP\b|https?:|www\.|[<>]|\x60{3}|(.{12,80})\1{2}/i.test(text)
  )
    throw new Error('Ei käyttökelpoista vastausta');
  return text;
}

// One dedicated worker per conversation. Termination also stops a pending
// download or generation, and releases the model's memory and hidden context.
export async function createLocal(onProgress, signal, download = false, id = 'qwen') {
  signal.throwIfAborted();
  if (!Object.hasOwn(models, id)) throw Error('unknown');
  if (download && navigator.storage?.estimate) {
    const estimate = await navigator.storage.estimate().catch(() => null);
    signal.throwIfAborted();
    if (estimate && estimate.quota - estimate.usage < (await modelState(id)).missing)
      throw Error('space');
    signal.throwIfAborted();
  }
  const worker = new Worker('/web/chat/model-worker.js', { type: 'module' });
  let active;
  let closed = false;
  function finish(ok, value) {
    const task = active;
    if (!task) return;
    active = null;
    clearTimeout(task.timer);
    ok ? task.resolve(value) : task.reject(value);
  }
  function destroy() {
    if (closed) return;
    closed = true;
    signal.removeEventListener('abort', destroy);
    worker.terminate();
    finish(false, new DOMException('Keskeytetty', 'AbortError'));
  }
  function send(data, timeout) {
    return new Promise((resolve, reject) => {
      if (active || closed) return reject(new Error('Malli ei ole valmis'));
      active = { resolve, reject, timer: setTimeout(destroy, timeout) };
      worker.postMessage(data);
    });
  }
  signal.addEventListener('abort', destroy, { once: true });
  worker.onerror = destroy;
  worker.onmessageerror = destroy;
  worker.onmessage = ({ data }) => {
    if (closed || !active) return;
    if (data.progress) onProgress(data.progress);
    else if (data.error) finish(false, new Error(data.error));
    else finish(true, data.answer);
  };
  try {
    await send({ init: true, download, id }, 15 * 60_000);
    return {
      destroy,
      async answer(question, grounding, history, stop) {
        stop?.throwIfAborted();
        stop?.addEventListener('abort', destroy, { once: true });
        try {
          const value = await send({ prompt: conversation(question, grounding, history) }, 150_000);
          return checkedAnswer(value);
        } finally {
          stop?.removeEventListener('abort', destroy);
        }
      }
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
