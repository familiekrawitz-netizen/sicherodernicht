(function (root) {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  // Keep the whole stamp and its caption in the visible area, above the mobile dock.
  function feedbackTarget(point, rect, viewport) {
    const left = Math.max(112, rect.left + 60);
    const right = Math.min(viewport.width - 112, rect.right - 60);
    const top = Math.max(72, rect.top + 60);
    const bottom = Math.min(viewport.height - (viewport.bottomInset ?? 180), rect.bottom - 90);
    if (right < left || bottom < top) return null;
    return { x: clamp(point.x, left, right), y: clamp(point.y, top, bottom) };
  }

  // Sample a single quadratic arc. Only transforms and opacity change during flight.
  function flightFrames(start, target) {
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const lift = Math.min(100, Math.max(32, Math.hypot(dx, dy) * 0.22));
    const controlY = Math.max(44, Math.min(start.y, target.y) - lift);
    return Array.from({ length: 41 }, (_, index) => {
      const t = index / 40;
      const x = dx * t;
      const y = 2 * (1 - t) * t * (controlY - start.y) + t * t * dy;
      const angle = Math.sin(Math.PI * t) * (dx < 0 ? -12 : 12);
      const scale = 0.72 + Math.sin(Math.PI * t) * 0.2;
      return {
        offset: t,
        opacity: Math.min(1, t * 10, (1 - t) * 8),
        transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${angle}deg) scale(${scale})`
      };
    });
  }

  const api = { feedbackTarget, flightFrames };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.AppMotion = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
