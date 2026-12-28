// Additional entry points for views that cover the desktop toolbar. MIT.
// None of these buttons have a command ID. They only open the same language dialog.
const locations = [
  ['moon19', 'header', '[data-moon="collapse"]'],
  ['m19-hud', '', ''],
  ['cruise-tools', '', ''],
  ['sys12-dialog', 'header', '[data-e="close"]'],
  ['cinema', 'header', '#cinema-exit'],
];

export function surfaceOptions20({ show, globe }) {
  const pending = new Map(locations.map(([id, child, before]) => [id, { child, before }]));
  function mount(host) {
    const place = host && pending.get(host.id);
    if (!place) return;
    const parent = place.child ? host.querySelector(place.child) : host;
    if (!parent) return;
    pending.delete(host.id);
    if (parent.querySelector('.language-extra20')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'language20-' + host.id;
    b.className = 'language-extra20';
    b.setAttribute('data-i18n-skip', '');
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-controls', 'languages20');
    b.title = 'Language · 语言 · Idioma';
    b.setAttribute('aria-label', b.title);
    b.innerHTML = globe;
    b.addEventListener('click', event => {
      event.stopPropagation();
      if (event.detail) b.blur();
      show();
    });
    parent.insertBefore(b, place.before ? parent.querySelector(place.before) : null);
  }
  for (const id of pending.keys()) mount(document.getElementById(id));
  if (!pending.size) return;
  // The app builds these panels after initialization. Watch only direct additions
  // to the body, never instrument values, playback frames or control state.
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) mount(node);
    if (!pending.size) observer.disconnect();
  });
  observer.observe(document.body, { childList: true });
}
