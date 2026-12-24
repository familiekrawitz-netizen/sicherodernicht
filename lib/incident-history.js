const DAY = 86400000;
const RETENTION = 180 * DAY;

function coarsePoint(report) {
  const lat = Math.round(report.lat * 200) / 200;
  const scale = Math.round(200 * Math.cos(lat * Math.PI / 180));
  return {lat, lng:Number((Math.round(report.lng * scale) / scale).toFixed(5))};
}

// Separate from reviewed warnings, including on legacy clients. No text or IDs.
const EARLY_WINDOW = 3600000;
function earlyWarnings(reports, now) {
  const occupied = new Set();
  const key = r => JSON.stringify(coarsePoint(r));
  for (const r of reports) {
    if (r.kind==='incident' && r.reason==='emergency' && r.status==='approved' && Date.parse(r.expiresAt)>now)
      occupied.add(key(r));
  }
  const result=[];
  for (const r of reports) {
    if (r.kind!=='incident' || r.reason!=='emergency' || r.status!=='open') continue;
    const start=Date.parse(r.createdAt);
    const end=Math.min(start+EARLY_WINDOW,Date.parse(r.expiresAt));
    if (!(start<=now && now<end) || occupied.has(key(r))) continue;
    occupied.add(key(r));
    result.push({...coarsePoint(r), category:'emergency', preliminary:true,
      source:'Community', title:'Ungeprüfter Hinweis', createdAt:r.createdAt, expiresAt:new Date(end).toISOString()});
  }
  return result;
}

// Keep only daily counters on a coarse grid. Never copy report IDs or device data.
function archiveIncidents(store, now, activeWindow) {
  const buckets = new Map();
  function add(row) {
    if (row.day * DAY <= now - RETENTION) return;
    const key = [row.day,row.lat,row.lng,row.category].join(':');
    const previous = buckets.get(key);
    if (previous) previous.count += row.count;
    else buckets.set(key, {...row});
  }
  for (const row of store.incidentHistory || []) add(row);
  store.moderationReports = store.moderationReports.filter(report => {
    if (report.kind !== 'incident' || report.status !== 'approved') return true;
    const timestamp = Date.parse(report.createdAt);
    const expires = typeof activeWindow === 'function' ? activeWindow(report) : timestamp + activeWindow;
    if (expires > now) return true;
    if (Number.isFinite(timestamp)) {
      add({day:Math.floor(timestamp / DAY), ...coarsePoint(report),
        category:report.reason, count:1});
    }
    return false;
  });
  store.incidentHistory = [...buckets.values()];
}

function publicHistory(store, now) {
  const groups = new Map();
  for (const {day,lat,lng,category,count} of store.incidentHistory) {
    const month = new Date(day*DAY).toISOString().slice(0,7);
    const key = [month,lat,lng,category].join(':');
    const group = groups.get(key) || {month,lat,lng,category,count:0,days7:0,days30:0,ageWeeks:26};
    const ageDays=Math.floor(now/DAY)-day;
    if (ageDays<7) group.days7+=count;
    if (ageDays<30) group.days30+=count;
    group.count += count;
    group.ageWeeks = Math.min(group.ageWeeks,Math.floor((now-day*DAY)/(7*DAY)));
    groups.set(key,group);
  }
  return [...groups.values()].sort((a,b)=>b.month.localeCompare(a.month));
}
module.exports = {archiveIncidents,publicHistory,earlyWarnings};
