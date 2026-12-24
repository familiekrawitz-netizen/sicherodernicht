(function (root) {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
  function presentation(value, isPrivate = false) {
    const score = Math.round(Math.max(1, Math.min(5, Number(value) || 3)) * 10) / 10;
    const tone = isPrivate ? 'private' : score >= 4.5 ? 'great' : score >= 3.5 ? 'good' : score >= 2.5 ? 'neutral' : score >= 1.5 ? 'poor' : 'bad';
    return { score, tone };
  }
  function markup({ value = 3, count = 0, isPrivate = false, variant = 'pebble', language = 'de', animate = false, label = '' } = {}) {
    const { score, tone } = presentation(value, isPrivate);
    const shape = ['pebble', 'post', 'airmail'].includes(variant) ? variant : 'pebble';
    const votes = Math.max(0, Math.floor(Number(count) || 0));
    const english = language === 'en';
    const displayed = english ? String(score) : String(score).replace('.', ',');
    const description = label || `${displayed} ${english ? 'out of 5 stars' : 'von 5 Sternen'}; ${isPrivate ? (english ? 'saved, only you' : 'gespeichert, nur du') : `${votes} ${english ? 'ratings' : 'Bewertungen'}`}`;
    return `<span class="modern-stamp variant-${shape} tone-${tone}${animate ? ' is-stamping' : ''}" role="img" aria-label="${escape(description)}"><span class="stamp-ink" aria-hidden="true"><b class="stamp-value">${displayed}</b><span class="stamp-star">★</span><i class="stamp-glint"></i></span>${isPrivate ? `<small class="stamp-private-label" aria-hidden="true">${english ? 'Only you' : 'Nur du'}</small>` : `<small class="stamp-votes" aria-hidden="true">${votes > 999 ? '999+' : votes}</small>`}<i class="stamp-twinkle" aria-hidden="true">✦</i></span>`;
  }
  const api = { presentation, markup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AppStamps = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
