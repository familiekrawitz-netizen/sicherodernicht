(function (root) {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[char]));
  function unit(seed) {
    let hash = 2166136261;
    for (const char of String(seed)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    return (hash >>> 0) / 4294967296;
  }
  // Display scale: 1 = very poor, 5 = very good. Interpolate the average,
  // instead of recolouring a whole region according to its latest vote.
  function color(value, isPrivate = false) {
    if (isPrivate) return '#87929f';
    const palette = [[218, 83, 102], [232, 140, 70], [225, 184, 61], [129, 183, 83], [36, 157, 115]];
    const score = clamp(Number(value) || 3, 1, 5) - 1;
    const lower = Math.floor(score);
    const next = Math.min(4, lower + 1);
    return '#' + palette[lower].map((channel, index) => Math.round(channel + (palette[next][index] - channel) * (score - lower)).toString(16).padStart(2, '0')).join('');
  }
  function radius(value) {
    const metres = Number(value);
    return Number.isFinite(metres) && metres > 0 ? metres : 175;
  }
  function edge(seed, angle) {
    // Smooth, stable irregularity. Even the outer edge stays inside the radius.
    return .84 + .075 * Math.sin(3 * angle + unit(seed) * 6.28)
      + .05 * Math.cos(5 * angle + unit(`${seed}:edge`) * 6.28);
  }
  function footprint(lat, lng, metres, seed, scale = 1) {
    return Array.from({ length: 48 }, (_, index) => {
      const angle = index / 48 * Math.PI * 2;
      const distance = radius(metres) * clamp(scale, 0, 1) * edge(seed, angle);
      return [Number(lat) + Math.sin(angle) * distance / 111320,
        Number(lng) + Math.cos(angle) * distance / (111320 * Math.max(.01, Math.cos(Number(lat) * Math.PI / 180)))];
    });
  }
  function particles(seed, radiusPixels, amount = 48) {
    const reach = Number.isFinite(Number(radiusPixels)) ? Math.max(0, Number(radiusPixels)) : 0;
    return Array.from({ length: clamp(Math.floor(amount), 0, 60) }, (_, index) => {
      const angle = (index * 2.39996323 + unit(`${seed}:${index}`)) % (Math.PI * 2);
      const distance = reach * edge(seed, angle) * Math.sqrt(.08 + .84 * unit(`${seed}:${index}:distance`));
      return { x: Math.cos(angle) * distance, y: -Math.sin(angle) * distance,
        size: 6 + unit(`${seed}:${index}:size`) * 7,
        turn: Math.round(unit(`${seed}:${index}:turn`) * 720 - 360),
        delay: Math.round(unit(`${seed}:${index}:delay`) * 150) };
    });
  }
  // Celebration is screen-sized; only footprint() represents geographic coverage.
  function burstRadius(radiusPixels) {
    return clamp(Number(radiusPixels) || 0, 110, 190);
  }
  function glitter(seed, radiusPixels, settleInRegion = false) {
    const landing = particles(seed, radiusPixels);
    return `<span class="ink-glitter${settleInRegion ? ' is-region-settling' : ''}" aria-hidden="true"><i class="ink-puff"></i><i class="ink-shockwave"></i>${particles(seed, burstRadius(radiusPixels)).map((p, index) => `<i class="ink-flake${index % 5 === 0 ? ' is-spark' : ''}" style="--flake-x:${p.x.toFixed(2)}px;--flake-y:${p.y.toFixed(2)}px;--land-x:${landing[index].x.toFixed(2)}px;--land-y:${landing[index].y.toFixed(2)}px;--flake-size:${p.size.toFixed(1)}px;--flake-turn:${p.turn}deg;--flake-delay:${p.delay}ms"></i>`).join('')}</span>`;
  }
  function label({ value, count, isPrivate = false, language = 'de', title = '' }) {
    const display = clamp(Math.round((Number(value) || 3) * 10) / 10, 1, 5);
    const text = language === 'en' ? String(display) : String(display).replace('.', ',');
    const detail = isPrivate ? (language === 'en' ? 'Only you' : 'Nur du') : String(Math.max(0, Math.floor(Number(count) || 0)));
    return `<span class="ink-map-label${isPrivate ? ' is-private' : ''}" role="img" aria-label="${escape(title)}" style="--ink-color:${color(display, isPrivate)}"><strong aria-hidden="true">${text}<span>★</span></strong><small aria-hidden="true">${detail}</small></span>`;
  }
  function freshness(timestamp, now = Date.now()) {
    const days = Math.floor((now - (typeof timestamp === 'number' ? timestamp : Date.parse(timestamp))) / 86400000);
    return Number.isFinite(days) ? 1 - .9 * clamp((days - 7) / 173, 0, 1) : 1;
  }
  const api = { color, radius, edge, footprint, particles, burstRadius, glitter, label, freshness };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AppInk = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
