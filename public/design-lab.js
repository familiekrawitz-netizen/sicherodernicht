(() => {
  'use strict';
  const status = document.getElementById('labStatus');
  const names = { pebble: 'Pebble', post: 'Poststempel', airmail: 'Luftpost' };

  function renderStamp(container, animate = false) {
    container.innerHTML = AppStamps.markup({
      value: Number(container.dataset.value),
      count: Number(container.dataset.count || 0),
      isPrivate: container.dataset.private === 'true',
      variant: container.dataset.stamp,
      language: 'de',
      animate
    });
  }

  if (!window.AppStamps || typeof window.AppStamps.markup !== 'function') {
    status.textContent = 'Die gemeinsame Stempelvorschau konnte nicht geladen werden. Bitte die Seite erneut öffnen.';
    document.querySelectorAll('[data-replay]').forEach((button) => { button.disabled = true; });
    return;
  }

  document.querySelectorAll('[data-stamp]').forEach((container) => renderStamp(container));
  document.querySelectorAll('[data-replay]').forEach((button) => {
    button.addEventListener('click', () => {
      const variant = button.dataset.replay;
      const card = button.closest('[data-design]');
      card.querySelectorAll('[data-preview]').forEach((container) => renderStamp(container, true));
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      status.textContent = reduced
        ? `${names[variant]}: statischer Aufdruck gezeigt. Reduzierte Bewegung ist aktiv. Es wurde keine Bewertung gesendet.`
        : `${names[variant]}: Beispiel-Aufdruck abgespielt. Es wurde keine Bewertung gesendet.`;
    });
  });
})();
