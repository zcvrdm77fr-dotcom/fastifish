import { actions } from '../actions.js';
import { updateFeedWeightLimit, session, feedApi } from './session.js';

async function handleFeedNewPost(){
  async function prepareImageForUpload(file) {
  const type = (file.type || '').toLowerCase();

  if (['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
    return file;
  }

  if (
    type === 'image/heic' ||
    type === 'image/heif' ||
    file.name.toLowerCase().endsWith('.heic') ||
    file.name.toLowerCase().endsWith('.heif')
  ) {
    const url = URL.createObjectURL(file);

    try {
      const img = new Image();

      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () =>
          reject(new Error('iPhonen HEIC-kuvaa ei voitu käsitellä.'));
        img.src = url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          result => result
            ? resolve(result)
            : reject(new Error('Kuvan muuntaminen epäonnistui.')),
          'image/jpeg',
          0.88
        );
      });

      return new File(
        [blob],
        file.name.replace(/\.(heic|heif)$/i, '.jpg'),
        { type: 'image/jpeg' }
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  throw new Error('Tätä kuvatyyppiä ei tueta.');
}
  const captionEl = document.getElementById('feedPostCaption');
  const fileInput = document.getElementById('feedPostImage');
  const speciesEl = document.getElementById('feedPostSpecies');
  const weightEl = document.getElementById('feedPostWeight');
  const lengthEl = document.getElementById('feedPostLength');
  const locationEl = document.getElementById('feedPostLocation');
  const shareLocationEl = document.getElementById('feedPostShareLocation');
  const lureEl = document.getElementById('feedPostLure');
  const errorEl = document.getElementById('feedPostError');
  const submitBtn = document.getElementById('feedPostSubmitBtn');
  const file = fileInput.files && fileInput.files[0];
  errorEl.hidden = true;

  if (!file) {
    errorEl.textContent = 'Valitse kuva ensin.';
    errorEl.hidden = false;
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    errorEl.textContent = 'Kuva on liian suuri (enintään 8 Mt).';
    errorEl.hidden = false;
    return;
  }

  if (weightEl.validity.badInput || (weightEl.value && (!speciesEl.value || !weightEl.validity.valid))) {
    errorEl.textContent = !speciesEl.value ? 'Valitse kalalaji, jos ilmoitat painon.' :
      'Anna paino gramman tarkkuudella kilogrammoina. '+document.getElementById('feedWeightHint').textContent;
    errorEl.hidden = false;
    (speciesEl.value ? weightEl : speciesEl).focus();
    return;
  }
 const uploadFile = await prepareImageForUpload(file);
 const formData = new FormData();
 formData.append('image', uploadFile, uploadFile.name);
 formData.append('caption', captionEl.value.trim());
 if (speciesEl.value) formData.append('species', speciesEl.value);
 if (weightEl.value) formData.append('weightKg', weightEl.value);
 if (lengthEl.value) formData.append('lengthCm', lengthEl.value);
 if (locationEl.value.trim() && shareLocationEl.checked) {
   formData.append('catchLocation', locationEl.value.trim());
   formData.append('shareLocation', '1');
 }
 if (lureEl.value.trim()) formData.append('lure', lureEl.value.trim());

  submitBtn.disabled = true;
  submitBtn.textContent = 'Tarkistetaan ja julkaistaan...';
  try {
    await feedApi('/api/posts', { method: 'POST', body: formData });
    captionEl.value = '';
    fileInput.value = '';
    speciesEl.value = '';
    weightEl.value = '';
    updateFeedWeightLimit();
    lengthEl.value = '';
    locationEl.value = '';
    shareLocationEl.checked = false;
    lureEl.value = '';
    document.getElementById('feedPostPreview').style.display = 'none';
    const composerForm = document.getElementById('feedComposerForm');
    const composerToggle = document.getElementById('feedComposerToggle');
    if (composerForm) composerForm.hidden = true;
    if (composerToggle) {
      composerToggle.setAttribute('aria-expanded', 'false');
      composerToggle.textContent = '＋ Lisää julkaisu';
    }
    await actions.loadFeed(true);
  } catch(e) {
    errorEl.textContent = e.message;
    errorEl.hidden = false;
    if (e.status === 401) { session.feedUser = null; actions.renderFeedAuth(); }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Julkaise';
  }
}

export { handleFeedNewPost };
