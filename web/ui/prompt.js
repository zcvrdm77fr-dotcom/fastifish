/** @param {string} message
 * @param {boolean} [confirm]
 * @returns {Promise<boolean>}
 */
export function promptAction(message, confirm = true) {
  const fi = document.documentElement.lang !== 'en';
  const dialog = document.createElement('dialog');
  const label = document.createElement('p');
  label.textContent = message;
  dialog.setAttribute('aria-label', message);
  dialog.className = 'action-dialog';
  const form = document.createElement('form');
  form.method = 'dialog';
  if (confirm) {
    const cancel = document.createElement('button');
    cancel.textContent = fi ? 'Peruuta' : 'Cancel';
    cancel.value = 'cancel';
    cancel.autofocus = true;
    form.append(cancel);
  }
  const accept = document.createElement('button');
  accept.value = 'ok';
  accept.textContent = confirm ? (fi ? 'Vahvista' : 'Confirm') : 'OK';
  accept.className = confirm ? 'danger' : 'primary';
  form.append(accept);
  dialog.append(label, form);
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener(
      'close',
      () => {
        dialog.remove();
        resolve(dialog.returnValue === 'ok');
      },
      { once: true }
    );
    dialog.showModal();
  });
}
