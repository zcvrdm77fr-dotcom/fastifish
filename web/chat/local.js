// These three files live only in this site's private browser storage.
// A new release must get explicit permission before downloading new weights.
export const directoryName = 'kalakaveri-gemma4-e2b-v1';
export const modelBytes = 2536786016;
export const engineBytes = 195370;
export const wasmBytes = 10126184;

export async function savedModel() {
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(directoryName);
    for (const [name, expected] of [
      ['model.gguf', modelBytes],
      ['engine.js', engineBytes],
      ['engine.wasm', wasmBytes]
    ]) {
      const file = await (await dir.getFileHandle(name)).getFile();
      if (file.size !== expected) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function canInstall() {
  return Boolean(
    globalThis.Worker &&
    globalThis.isSecureContext &&
    globalThis.WebAssembly &&
    navigator.storage?.getDirectory &&
    globalThis.FileSystemFileHandle?.prototype.createWritable &&
    crypto.subtle &&
    (!navigator.deviceMemory || navigator.deviceMemory >= 4)
  );
}

export async function removeModel() {
  const root = await navigator.storage.getDirectory();
  try {
    await root.removeEntry(directoryName, { recursive: true });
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
  const text = result?.trim().replace(/\*\*/g, '');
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
export async function createLocal(onProgress, signal, download = false) {
  signal.throwIfAborted();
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
    await send({ init: true, download }, 15 * 60_000);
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
