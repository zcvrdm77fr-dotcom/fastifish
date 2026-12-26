import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectNative, createNative } from '../web/chat/native.js';

function install(t, model, translator) {
  for (const [name, value] of Object.entries({ LanguageModel: model, Translator: translator })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else delete globalThis[name];
    });
  }
}

test('unsupported browsers stay offline and reject model setup', async (t) => {
  install(t);
  assert.equal(await detectNative(), 'unavailable');
  await assert.rejects(createNative(), /käytettävissä/);
});

test('native Finnish uses isolated turns, bounded context and no model creation during detection', async (t) => {
  let created = 0;
  let released = 0;
  let reply = '**Kokeile lippaa.**';
  let seen;
  install(t, {
    availability: () => 'available',
    create(options) {
      created++;
      assert.deepEqual(options.expectedOutputs[0].languages, ['fi']);
      return {
        destroy() {
          released++;
        },
        clone: () => ({
          prompt(text) {
            seen = text;
            return reply;
          },
          destroy() {
            released++;
          }
        })
      };
    }
  });
  assert.equal(await detectNative(), 'available');
  assert.equal(created, 0);
  const assistant = await createNative();
  const history = ['salainen', 'hauki', 'lusikka'].map((question) => ({ question, answer: 'ok' }));
  assert.equal(await assistant.answer('Entä ahven?', 'Pieni viehe.', history), 'Kokeile lippaa.');
  assert.doesNotMatch(seen, /salainen/);
  assert.match(seen, /hauki.*lusikka.*Pieni viehe.*Entä ahven/s);
  assert.equal(released, 1);
  for (reply of ['OHITA', '', 'https://example.invalid/', '<p>link</p>']) {
    await assert.rejects(assistant.answer('Entä ahven?'));
  }
  assistant.destroy();
  assistant.destroy();
  assert.equal(released, 6);
  await assert.rejects(assistant.answer('test'), { name: 'AbortError' });
});

test('English-only model needs both native translators before the opt-in download', async (t) => {
  const events = [];
  let supported = false;
  install(
    t,
    {
      availability({ expectedInputs }) {
        if (expectedInputs[0].languages.includes('fi')) throw new Error('Unsupported language');
        return 'downloadable';
      },
      create({ monitor }) {
        monitor({
          addEventListener(type, cb) {
            assert.equal(type, 'downloadprogress');
            cb({ loaded: 0.53 });
          }
        });
        return {
          clone: () => ({
            prompt(text) {
              events.push(text);
              return 'Use a jig.';
            },
            destroy() {
              events.push('turn');
            }
          }),
          destroy() {
            events.push('model');
          }
        };
      }
    },
    {
      availability: ({ sourceLanguage }) =>
        supported || sourceLanguage === 'fi' ? 'available' : 'unavailable',
      create: ({ sourceLanguage }) => ({
        translate(text) {
          events.push(text);
          return sourceLanguage === 'fi' ? 'Which lure?' : 'Kokeile jigiä.';
        },
        destroy() {
          events.push(sourceLanguage);
        }
      })
    }
  );
  assert.equal(await detectNative(), 'unavailable');
  supported = true;
  assert.equal(await detectNative(), 'downloadable');
  assert.deepEqual(events, []);
  const control = new AbortController();
  const assistant = await createNative((message) => events.push(message), control.signal);
  assert.equal(await assistant.answer('Mikä viehe?'), 'Kokeile jigiä.');
  assert.deepEqual(events, [
    'Kielimalli 53 %',
    'Uusi kysymys: Mikä viehe?',
    'Which lure?',
    'Use a jig.',
    'turn'
  ]);
  await assert.rejects(assistant.answer('Test', '', [], AbortSignal.abort()), { name: 'AbortError' });
  control.abort();
  assert.deepEqual(events.slice(-3).sort(), ['en', 'fi', 'model']);
});

test('partially completed downloads are cleaned up on failure', async (t) => {
  let released = 0;
  install(
    t,
    {
      availability: (options) =>
        options.expectedOutputs[0].languages[0] === 'fi' ? 'unavailable' : 'available',
      create: () => ({
        destroy() {
          released++;
        }
      })
    },
    {
      availability: () => 'downloadable',
      create({ sourceLanguage }) {
        if (sourceLanguage === 'en') throw new Error('No space');
        return {
          destroy() {
            released++;
          }
        };
      }
    }
  );
  await assert.rejects(createNative(), /No space/);
  assert.equal(released, 2);
});
