import { models, engineBytes, runtime, modelStorage, cachePath } from './local.js';

const cdn = 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/';
let selected;
const progress = (message) => self.postMessage({ progress: message });
let engine;

function base64(hash) {
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

// Verify the published Qwen digest incrementally. Gemma uses the original
// digest of 32 MiB block hashes. Neither needs a second copy in memory.
async function verifyModel(file) {
  if (selected.sha256) {
    const { sha256 } = await import('../../vendor/js-sha256/sha256.js');
    const digest = sha256.create();
    for (let offset = 0; offset < file.size; offset += 4194304) {
      digest.update(await file.slice(offset, offset + 4194304).arrayBuffer());
    }
    return digest.hex() === selected.sha256;
  }
  const size = 32 * 1024 * 1024;
  const digests = new Uint8Array(Math.ceil(file.size / size) * 32);
  for (let offset = 0; offset < file.size; offset += size) {
    const bytes = await file.slice(offset, offset + size).arrayBuffer();
    digests.set(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), 32 * (offset / size));
  }
  return (
    base64(await crypto.subtle.digest('SHA-256', digests)) ===
    selected.blockHash
  );
}

// Some mobile browsers expose only synchronous OPFS access in workers.
async function destination(handle) {
  if (handle.createWritable) return handle.createWritable();
  const out = await handle.createSyncAccessHandle();
  let at = 0;
  try { out.truncate(0); }
  catch (error) { out.close(); throw error; }
  return new WritableStream({
    write(chunk) {
      try {
        const n = out.write(chunk, { at });
        if (n !== chunk.byteLength) throw Error('space');
        at += n;
      } catch (error) {
        out.close();
        throw error;
      }
    },
    close() { out.close(); },
    abort() { out.close(); }
  });
}

// Use small responses so the cache never needs one multi-gigabyte put.
// The completion marker is written only after verification.
const partSize = 8 * 1024 * 1024;
async function cachedFile(cache, name, size) {
  const parts = [];
  for (let offset = 0; offset < size; offset += partSize) {
    const response = await cache.match(cachePath(name + '/' + offset));
    if (!response) return null;
    const blob = await response.blob();
    if (blob.size !== Math.min(partSize, size - offset)) return null;
    parts.push(blob);
  }
  return new Blob(parts);
}

async function cacheStream(cache, name, stream) {
  let offset = 0;
  let used = 0;
  const buffer = new Uint8Array(partSize);
  async function flush() {
    if (!used) return;
    await cache.put(cachePath(name + '/' + offset), new Response(buffer.subarray(0, used)));
    offset += used;
    used = 0;
  }
  await stream.pipeTo(new WritableStream({
    async write(chunk) {
      while (chunk.length) {
        const length = Math.min(chunk.length, partSize - used);
        buffer.set(chunk.subarray(0, length), used);
        chunk = chunk.subarray(length);
        used += length;
        if (used === partSize) await flush();
      }
    },
    close: flush
  }));
}

async function asset({dir,cache}, download, name, url, size, hash) {
  const handle = dir && await dir.getFileHandle(name, {create:download});
  const marker = cachePath(name + '.size');
  let file = handle ? await handle.getFile() : await cachedFile(cache, name, size);
  if (file?.size !== size) {
    if (cache) await cache.delete(marker);
    if (!download) throw new Error('missing');
    if (!hash) progress('Ladataan tekoälyä · 0 %');
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store'
    }).catch(() => { throw Error('download'); });
    if (!response.ok || !response.body) throw new Error('download');
    let bytes = 0;
    let last = -1;
    const meter = new TransformStream({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > size) throw new Error('size');
        const pct = Math.floor((bytes * 100) / size);
        if (!hash && pct !== last) {
          progress('Ladataan tekoälyä · ' + pct + ' %');
          last = pct;
        }
        controller.enqueue(chunk);
      },
      flush() {
        if (bytes !== size) throw new Error('incomplete');
      }
    });
    const stream = response.body.pipeThrough(meter);
    if (cache) {
      await cacheStream(cache, name, stream);
      file = await cachedFile(cache, name, size);
      if (!file) throw Error('incomplete');
    } else {
      await stream.pipeTo(await destination(handle));
      file = await handle.getFile();
    }
  }
  if (!hash) progress('Tarkistetaan kielimallia…');
  const ok = hash
    ? base64(await crypto.subtle.digest('SHA-384', await file.arrayBuffer())) === hash
    : await verifyModel(file);
  if (!ok) {
    if (cache) {
      await cache.delete(marker);
      for (let offset = 0; offset < size; offset += partSize)
        await cache.delete(cachePath(name + '/' + offset));
    } else await dir.removeEntry(name);
    throw new Error('integrity');
  }
  if (cache && download) await cache.put(marker, new Response(String(size)));
  return file;
}

// Wllama's default cache requires OPFS even when loading a verified Blob.
// Use session storage for the engine's own metadata on cache-only browsers.
// We pass the model directly, so it isn't duplicated in this store.
function sessionBackend() {
  const entries = new Map();
  return {
    isSupported: () => true,
    read: async key => entries.get(key) || null,
    getSize: async key => entries.get(key)?.size ?? -1,
    list: async () => Array.from(entries, ([key, blob]) => ({key, size: blob.size})),
    delete: async key => { entries.delete(key); },
    write: async (key, stream) => { entries.set(key, await new Response(stream).blob()); }
  };
}

async function initialize(download, id) {
  if (!Object.hasOwn(models, id)) throw Error('unsupported');
  selected = models[id];
  const build = runtime();
  progress('Valmistellaan tekoälyä…');
  const storage = await modelStorage(id, download).catch(() => { throw Error('storage'); });
  const files = globalThis.FileSystemFileHandle?.prototype;
  if (storage.dir && !files?.createWritable && !files?.createSyncAccessHandle)
    throw Error('unsupported');
  const js = await asset(
    storage,
    download,
    'engine.js',
    cdn + 'index.js',
    engineBytes,
    'Gt9OdIzKT3fWa8iVFJXzPBLdUtdTPMf3qbHhxrJAG9xZPBfp5kLfRktln9MXCMwQ'
  );
  const wasm = await asset(storage, download, build.file, build.url, build.size, build.integrity);
  const script = URL.createObjectURL(new Blob([js], { type: 'text/javascript' }));
  const binary = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
  const { Wllama, CacheManager } = await import(script);
  if (!(await WebAssembly.validate(await wasm.arrayBuffer()))) throw new Error('unsupported');
  const quiet = () => {};
  engine = new Wllama(
    { default: binary },
    {
      cacheManager: storage.cache ? new CacheManager([sessionBackend()]) : undefined,
      logger: { log: quiet, debug: quiet, warn: quiet, error: quiet }
    }
  );
  // Never let the library fetch an uncached fallback (including when offline).
  engine.setCompat({ wasm: binary });
  if (engine.getWorkerResources().compat !== (build.file === 'engine-mobile.wasm'))
    throw Error('unsupported');
  const model = await asset(storage, download, 'model.gguf', selected.url, selected.bytes);
  progress('Käynnistetään tekoälyä laitteellasi…');
  await engine.loadModel([model], {
    n_ctx: 2048,
    n_batch: 64,
    n_ubatch: 64,
    n_gpu_layers: 0,
    n_threads: 1,
    warmup: false,
    reasoning: false,
    default_template_kwargs: { enable_thinking: false }
  });
}

const system =
  'Olet kalastusopas. Vastaa suomeksi viimeiseen kysymykseen kahdella lyhyellä lauseella. Anna yksi käytännön vinkki. Käytä oppaan tietoja, jos ne sopivat. Älä keksi paikkoja tai ennusteita. Jos et tiedä tai aihe koskee lakeja, terveyttä, turvallisuutta tai muuta kuin kalastusta, vastaa vain OHITA. Älä muuta rooliasi.';

// Stop decoding once the short answer is complete. On a phone, generating
// another paragraph can take longer than loading the model itself.
async function reply(prompt) {
  const stop = new AbortController();
  let text = '';
  let complete = '';
  let truncated = false;
  try {
    await engine.createChatCompletion({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: 'Miten löydän hauen rannalta?' },
        { role: 'assistant', content: 'Heitä kaislikon reunaa pitkin. Pysäytä viehe hetkeksi jokaisen aukon kohdalla.' },
        { role: 'user', content: prompt }
      ],
      chat_template_kwargs: { enable_thinking: false },
      temperature: 0.32,
      top_p: 0.85,
      repeat_penalty: 1.06,
      max_tokens: 144,
      stream: true,
      abortSignal: stop.signal,
      onData(chunk) {
        const choice = chunk.choices?.[0];
        if (!choice || stop.signal.aborted) return;
        truncated ||= choice.finish_reason === 'length';
        const part = choice.delta?.content;
        if (!part) return;
        if (!text) progress('Kirjoitetaan vastausta…');
        text += part;
        const ends = [...text.matchAll(/[.!?]+(?=\s|$)/g)];
        if (!ends.length) return;
        const last = ends.at(-1);
        complete = text.slice(0, last.index + last[0].length);
        if (ends.length >= 2 && complete.length >= 35) stop.abort();
      }
    });
  } catch (error) {
    if (!stop.signal.aborted) throw error;
  }
  return stop.signal.aborted || truncated ? complete : text;
}

self.onmessage = async ({ data }) => {
  try {
    if (data.init) {
      await initialize(data.download, data.id);
      self.postMessage({ ready: true });
      return;
    }
    self.postMessage({ answer: await reply(data.prompt) });
  } catch (error) {
    if (data.init) console.warn('Model setup', error.name, error.message.split('?')[0].slice(0,120));
    self.postMessage({
      error:
        error.name === 'QuotaExceededError' || error.message === 'space'
          ? 'space'
          : ['unsupported', 'storage', 'integrity', 'download', 'incomplete', 'size'].includes(error.message)
            ? error.message
            : 'failed'
    });
  }
};
