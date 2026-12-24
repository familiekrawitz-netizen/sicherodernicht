(function (root) {
  'use strict';
  function validPoint(p) {
    return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
  }
  function activeWarnings(feed, now) {
    const issued = Date.parse(feed?.issuedAt);
    if (!Number.isFinite(issued) || issued > now || now - issued > 120000 || !Array.isArray(feed.warnings)) return null;
    const result = [];
    for (const warning of [...feed.warnings,...(Array.isArray(feed.preliminary)?feed.preliminary:[])]) {
      const start = Date.parse(warning?.createdAt);
      const end = Date.parse(warning?.expiresAt);
      if (!validPoint(warning) || !(start < end) || !warning.source?.trim?.() || !warning.title?.trim?.()) return null;
      if (start <= now && now < end) result.push(warning);
    }
    return result;
  }
  function impressions(cells, distance) {
    const nearby = cells.filter(c => validPoint(c) && c.count >= 3 && Number.isFinite(c.averageScore) && c.averageScore >= 1 && c.averageScore <= 5)
      .map(c => ({...c, distance: distance(c), radius: c.radiusMeters > 0 ? c.radiusMeters : 175}))
      .sort((a,b) => a.distance - b.distance);
    return {
      local: nearby.find(c => c.distance <= c.radius),
      poorer: nearby.find(c => c.distance > c.radius && c.distance <= 1500 && c.averageScore >= 3.5)
    };
  }
  function direction(angle, english) {
    const names = english ? ['North','North-east','East','South-east','South','South-west','West','North-west']
      : ['Norden','Nordosten','Osten','Südosten','Süden','Südwesten','Westen','Nordwesten'];
    return names[Math.round(angle / 45) % 8];
  }
  function stars(average) {
    return Math.round((6 - average)*10)/10;
  }
  function destinationLabel(entry) {
    const a=entry.address || {};
    const street=a.road || a.pedestrian || a.square || a.footway || a.place;
    const city=a.city || a.town || a.village || a.municipality;
    if (street && city) return [street,a.house_number].filter(Boolean).join(' ')+', '+city;
    const parts=String(entry.display_name || '').split(', ');
    const n=parts.findIndex(p=>/^\d{1,4}[a-z]?$/i.test(p));
    const postal=parts.findIndex(p=>/^\d{5}$/.test(p));
    if (n>=0 && postal>n+2 && parts[postal-1]) return parts[n+1]+' '+parts[n]+', '+parts[postal-1];
    return entry.display_name;
  }
  function historyInRange(history,days,contains) {
    return history.filter(contains).map(p=>({...p,count:days==='180'?p.count:p['days'+days]}))
      .filter(p=>Number.isFinite(p.count) && p.count>0);
  }
  function destinationDetail(result) {
    if (!result.shortLabel || result.shortLabel===result.label) return '';
    const parts=result.label.split(', ');
    const extra=parts.filter(part=>!result.shortLabel.split(', ').includes(part) &&
      !result.shortLabel.startsWith(part+' ') && !result.shortLabel.includes(' '+part+','));
    return extra.length ? [...new Set(extra)].join(' · ') : '';
  }
  const api = {activeWarnings, impressions, direction, stars, destinationLabel, historyInRange, destinationDetail};
  if (typeof module !== 'undefined') module.exports = api;
  else root.LocalOrientation = api;
})(globalThis);
