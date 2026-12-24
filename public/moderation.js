'use strict';
const byId = id => document.getElementById(id);
let session = '';
function request(path, data) {
  return AppRequests.requestJson('/api/admin/'+path, {
    method:data?'POST':'GET', cache:'no-store',
    headers:session ? {Authorization:'Bearer '+session} : {},
    body:JSON.stringify(data)
  });
}
function clearSession() {
  session = '';
  byId('reports').replaceChildren();
  byId('actions').hidden = true;
  byId('login').hidden = false;
  byId('login').reset();
  byId('message').textContent = '';
}
async function run(action) {
  const buttons = [...document.querySelectorAll('button:enabled')];
  buttons.forEach(b => b.disabled = true);
  try { await action(); }
  catch (error) {
    if (error.status === 401) clearSession();
    byId('message').textContent = error.message;
  } finally { buttons.forEach(b => b.disabled = false); }
}
const labels = {accident:'Unfall',fire:'Brand',obstruction:'Blockierter Weg',other:'Sonstiges Ereignis',emergency:'Schwere Gefahrenlage',outage:'Stromausfall',response:'Polizei-/Feuerwehreinsatz',weather:'Unwetter'};
function render({moderationReports}) {
  if (!session) return;
  const reports = byId('reports');
  reports.replaceChildren();
  for (const r of moderationReports) {
    const expires = new Date(r.expiresAt || Date.parse(r.createdAt)+1800000);
    if (r.kind !== 'incident' || !['open','approved'].includes(r.status) || expires <= Date.now()) continue;
    const card = document.createElement('article');
    const open = r.status === 'open';
    const title = document.createElement('h2');
    title.textContent = (r.reason==='weather'?'Unwetter':labels[r.reason])+' · '+(open?'Offen':'Veröffentlicht');
    const detail = document.createElement('p');
    detail.textContent = 'Rasterpunkt '+r.lat+', '+r.lng+' · Letzter Eingang '+new Date(r.createdAt).toLocaleString('de-DE')+' · Ablauf '+expires.toLocaleString('de-DE')+(open?'':' · Hinweise '+(r.count||1));
    card.append(title,detail);
    function action(text,status) {
      const button = document.createElement('button');
      button.textContent = text;
      button.onclick = () => run(async () => render(await request('moderation',{id:r.id,status,verified:status==='approved'})));
      card.append(button);
      return button;
    }
    if (open) {
      const label = document.createElement('label');
      const verified = document.createElement('input');
      verified.type = 'checkbox';
      label.append(verified,' Ort und Ereignis unabhängig bestätigt');
      card.append(label);
      const approve = action('Öffentlich freigeben','approved');
      approve.disabled = true;
      verified.onchange = () => { approve.disabled = !verified.checked; };
      action('Ablehnen','rejected');
    } else action('Warnung zurückziehen','resolved');
    reports.append(card);
  }
  byId('message').textContent = reports.children.length+' aktuelle Hinweise · Stand '+new Date().toLocaleTimeString('de-DE');
}
const refresh = async () => render(await request('catalog'));
byId('login').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  run(async () => {
    const data = Object.fromEntries(new FormData(form));
    form.reset();
    session = (await request('login',data)).token;
    form.hidden = true;
    byId('actions').hidden = false;
    await refresh();
  });
};
byId('refresh').onclick = () => run(refresh);
byId('logout').onclick = () => run(async () => {
  try { await request('logout',{}); } finally { clearSession(); }
});
window.addEventListener('pagehide',clearSession);
