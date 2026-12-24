'use strict';
const URL_DWD = 'https://maps.dwd.de/geoserver/dwd/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=dwd:Warnungen_Gemeinden_vereinigt&outputFormat=application/json&srsName=EPSG:4326';
const MAX_AGE = 600000;
function parseWeather(data, now) {
  const timestamp = Date.parse(data.timeStamp);
  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features) ||
      data.numberMatched !== data.features.length || !Number.isFinite(timestamp) ||
      timestamp > now + 60000 || now - timestamp >= MAX_AGE) throw Error('Invalid DWD snapshot');
  const alerts = new Map();
  for (const {properties:p, geometry} of data.features) {
    if (p.STATUS !== 'Actual' || p.SCOPE !== 'Public' || !['Alert','Update'].includes(p.MSGTYPE)) continue;
    const start = Date.parse(p.ONSET || p.EFFECTIVE), end = Date.parse(p.EXPIRES);
    if (!p.IDENTIFIER || !p.HEADLINE || !(start < end)) throw Error('Incomplete DWD message');
    if (end <= now) continue;
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    if (!['Polygon','MultiPolygon'].includes(geometry.type) || !polygons.length) throw Error('DWD geometry');
    for (const polygon of polygons) {
      if (!polygon.length) throw Error('Empty area');
      for (const ring of polygon) {
        if (ring.length < 4 || !ring.every(([x,y])=>Number.isFinite(x) && Number.isFinite(y) && x>=4 && x<=17 && y>=46 && y<=57)) throw Error('Invalid coordinates');
      }
    }
    alerts.set(p.IDENTIFIER,{id:p.IDENTIFIER,start,end,polygons,title:p.HEADLINE,
      severity:p.SEVERITY,description:p.DESCRIPTION,instruction:p.INSTRUCTION,license:p.EC_LICENSE,
      altitude:p.ALTITUDE,ceiling:p.CEILING,category:'weather',source:'DWD'});
  }
  return {timestamp,alerts:[...alerts.values()]};
}
function weatherService(fetcher=fetch, clock=Date.now) {
  let cache, pending, lastAttempt = -Infinity, failed = false;
  async function update() {
    try {
      const response = await fetcher(URL_DWD,{redirect:'error',signal:AbortSignal.timeout(45000)});
      if (!response.ok) throw Error('DWD unavailable');
      const chunks = [];
      let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > 24000000) throw Error('DWD response too large');
        chunks.push(chunk);
      }
      const next = parseWeather(JSON.parse(Buffer.concat(chunks).toString()),clock());
      if (cache && next.timestamp < cache.timestamp) throw Error('Older DWD snapshot');
      cache = next;
      failed = false;
    } catch (error) { failed = true; console.warn('DWD:',error.message); }
  }
  return async function read() {
    if (!pending && clock()-lastAttempt >= 120000) {
      lastAttempt = clock();
      pending = update().finally(()=>{pending=null;});
    }
    if (pending) await pending;
    if (!cache || clock()-cache.timestamp >= MAX_AGE) return {status:'unavailable',alerts:[]};
    return {...cache,status:failed?'stale':'ok'};
  };
}
module.exports = {weatherService,parseWeather};
