const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const { SnapshotRepository, StorageError, storageConfig } = require('./lib/storage');
const { createBackup } = require('./lib/backup');

function loadLocalEnv() {
  const envFile = path.join(__dirname, '.env.local');
  if (!fs.existsSync(envFile)) return;
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const index = trimmed.indexOf('=');
    if (index === -1) return;
    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) return;
    process.env[key] = rawValue.replace(/^['"]|['"]$/g, '');
  });
}

loadLocalEnv();

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const DATABASE_FILE = path.join(DATA_DIR, 'store.sqlite');
const LEGACY_FILE = path.join(DATA_DIR, 'reports.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const COMPANY_ALERT_TYPES = ['gun', 'knife', 'violence', 'mob'];
const FUN_TAGS = ['first_kiss', 'sport_success', 'best_recovery', 'kind_people', 'interesting_area'];
const PUBLIC_SCORES = [1, 2, 3, 4, 5];
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;
const COMPANY_LOCATION_TTL_MS = 1000 * 60 * 60 * 4;
const PUBLIC_RATING_TTL_MS = 1000 * 60 * 60 * 24 * 365 * 2;
const FUN_REPORT_TTL_MS = 1000 * 60 * 60 * 24 * 365;
const ALERT_TTL_MS = 1000 * 60 * 60 * 24 * 365;
const PRIVATE_ALERT_AUDIT_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const COMPANY_ALERT_AUDIT_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const SECURITY_EVENT_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const PUBLIC_RATING_COOLDOWN_MS = 1000 * 60 * 45;
const PUBLIC_RATING_ACTIVITY_TTL_MS = 1000 * 60 * 60 * 24;
const PUBLIC_RATING_PATTERN_WINDOW_MS = 1000 * 60 * 10;
const PUBLIC_RATING_DEVICE_HOURLY_LIMIT = Math.max(3, Number(process.env.PUBLIC_RATING_DEVICE_HOURLY_LIMIT || 5));
const PUBLIC_RATING_DEVICE_DAILY_LIMIT = Math.max(PUBLIC_RATING_DEVICE_HOURLY_LIMIT, Number(process.env.PUBLIC_RATING_DEVICE_DAILY_LIMIT || 15));
const PUBLIC_RATING_IP_HOURLY_LIMIT = Math.max(20, Number(process.env.PUBLIC_RATING_IP_HOURLY_LIMIT || 120));
const PUBLIC_RATING_IP_DAILY_LIMIT = Math.max(PUBLIC_RATING_IP_HOURLY_LIMIT, Number(process.env.PUBLIC_RATING_IP_DAILY_LIMIT || 500));
const FUN_REPORT_COOLDOWN_MS = 1000 * 60 * 15;
const LOGIN_ATTEMPT_WINDOW_MS = 1000 * 60 * 15;
const LOGIN_BLOCK_MS = 1000 * 60 * 15;
const REGISTRATION_SUCCESS_COOLDOWN_MS = 1000 * 60 * 10;
const MAX_LOGIN_FAILURES = 3;
const PUBLIC_ALERT_VISIBILITY_MS = 1000 * 60 * 60 * 24;
const INCIDENT_TYPES = new Map([['accident','Unfall'], ['fire','Brand'], ['obstruction','Blockierter Weg'], ['other','Sonstiges Ereignis']]);
INCIDENT_TYPES.set('outage','Stromausfall');
INCIDENT_TYPES.set('emergency','Schwere Gefahrenlage');
const readWeather = require('./lib/weather').weatherService();
INCIDENT_TYPES.set('weather','Unwetter');
INCIDENT_TYPES.set('response','Polizei-/Feuerwehreinsatz');
const incidentHours = {accident:2, obstruction:2, other:2, fire:4, emergency:6, outage:12, weather:2, response:2};
function incidentExpiry(report) {
  // Previously issued reports keep their original deadline.
  return Date.parse(report.expiresAt || '') || Date.parse(report.createdAt) + 1800000;
}
const { archiveIncidents, publicHistory, earlyWarnings } = require('./lib/incident-history');
const PUBLIC_CELL_MIN_RATINGS = Math.max(3, Number(process.env.PUBLIC_CELL_MIN_RATINGS || 3));
const PUBLIC_CLUSTER_RADIUS_METERS = Math.max(125, Number(process.env.PUBLIC_CLUSTER_RADIUS_METERS || 175));
const MODERATION_REPORT_TTL_MS = 1000 * 60 * 60 * 24 * 180;
const ANTI_SPAM_SALT = 'sicherodernicht-privacy-first-v1';
const ANTI_ABUSE_SECRET_FILE = path.join(DATA_DIR, '.anti-abuse-secret');
const DEVICE_COOKIE = 'sicherodernicht_device';
const DEVICE_COOKIE_TTL_SECONDS = 60 * 60 * 24 * 365;
const ADMIN_CODE = String(process.env.ADMIN_CODE || '').trim().toLowerCase();
const ADMIN_PIN = String(process.env.ADMIN_PIN || '').trim();
const TEST_ACCESS_CODE = String(process.env.TEST_ACCESS_CODE || '').trim();
if (process.env.REQUIRE_TEST_ACCESS === 'true' && !TEST_ACCESS_CODE) {
  throw new Error('Testversion ohne TEST_ACCESS_CODE nicht gestartet.');
}
const PUBLIC_BASE_URL = String(process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
const NEWSLETTER_FROM_EMAIL = normalizeEmail(process.env.NEWSLETTER_FROM_EMAIL || '');
const ALLOWED_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
);
const TEST_ACCESS_COOKIE = 'sicherodernicht_test_access';
const TEST_ACCESS_TTL_MS = 1000 * 60 * 60 * 24 * 14;
const TRUST_PROXY = String(process.env.TRUST_PROXY || '').toLowerCase() === 'true';
const IS_PRODUCTION = String(process.env.NODE_ENV || '').toLowerCase() === 'production';
const DEMO_MODE = String(process.env.DEMO_MODE || (IS_PRODUCTION ? 'false' : 'true')).toLowerCase() === 'true';
if (IS_PRODUCTION && DEMO_MODE) throw new Error('DEMO_MODE darf in Produktion nicht aktiviert werden.');
const STORAGE_CONFIG = storageConfig();
if (IS_PRODUCTION && (STORAGE_CONFIG.mode !== 'postgres' || !TEST_ACCESS_CODE)) {
  throw new Error('Testdienst benötigt PostgreSQL und Passwortschutz.');
}
const TEST_ACCESS_MAX_FAILURES = 5;
const testAccessAttempts = new Map();
let repository;
const storeRevision = Symbol('storeRevision');
const storeOriginal = Symbol('storeOriginal');
let antiAbuseSecret = '';

const defaultStore = () => ({
  ratings: [],
  alerts: [],
  alertAudits: [],
  securityEvents: [],
  moderationReports: [],
  incidentHistory: [],
  funReports: [],
  sessions: [],
  adminSessions: [],
  cooldowns: [],
  users: [],
  companies: [
    {
      id: 'company-safeguard',
      name: 'SafeGuard',
      color: '#0f766e',
      logoText: 'SG'
    },
    {
      id: 'company-cityshield',
      name: 'CityShield',
      color: '#1d4ed8',
      logoText: 'CS'
    },
    {
      id: 'company-nordwacht',
      name: 'NordWacht',
      color: '#b45309',
      logoText: 'NW'
    }
  ],
  emergencyPlaces: [
    {
      id: 'place-police-alex',
      kind: 'police',
      name: 'Polizeiwache Alexanderplatz',
      address: 'Keibelstrasse 35, 10178 Berlin',
      lat: 52.521918,
      lng: 13.413215
    },
    {
      id: 'place-hospital-charite',
      kind: 'hospital',
      name: 'Charite Campus Mitte',
      address: 'Chariteplatz 1, 10117 Berlin',
      lat: 52.525125,
      lng: 13.376665
    },
    {
      id: 'place-police-zoo',
      kind: 'police',
      name: 'Polizei Zoologischer Garten',
      address: 'Rankestrasse 6, 10789 Berlin',
      lat: 52.505103,
      lng: 13.332166
    },
    {
      id: 'place-hospital-neukoelln',
      kind: 'hospital',
      name: 'Vivantes Neukolln',
      address: 'Rudower Strasse 48, 12351 Berlin',
      lat: 52.453019,
      lng: 13.43443
    }
  ],
  places: [
    {
      id: 'preset-alex',
      label: 'Alexanderplatz, Berlin',
      lat: 52.521918,
      lng: 13.413215
    },
    {
      id: 'preset-brandenburger-tor',
      label: 'Brandenburger Tor, Berlin',
      lat: 52.516275,
      lng: 13.377704
    },
    {
      id: 'preset-ostkreuz',
      label: 'Ostkreuz, Berlin',
      lat: 52.50315,
      lng: 13.469011
    },
    {
      id: 'preset-hamburg-hbf',
      label: 'Hauptbahnhof, Hamburg',
      lat: 53.552772,
      lng: 10.006683
    },
    {
      id: 'preset-koeln-dom',
      label: 'Kolner Dom, Koln',
      lat: 50.941278,
      lng: 6.958281
    }
  ]
});

function ensureFiles() {
  if (STORAGE_CONFIG.mode === 'postgres') {
    antiAbuseSecret = process.env.ANTI_ABUSE_SECRET.trim();
    repository = require('./lib/postgres').openPostgres(process.env.DATABASE_URL);
    return;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(STORE_FILE)) {
    const seeded = defaultStore();
    if (fs.existsSync(LEGACY_FILE)) {
      try {
        const legacy = JSON.parse(fs.readFileSync(LEGACY_FILE, 'utf8'));
        if (Array.isArray(legacy)) {
          seeded.ratings = legacy
            .map((entry) => ({
              id: entry.id || `legacy-${Date.now()}`,
              cellId: cellIdFor(Number(entry.lat), Number(entry.lng)),
              lat: Number(entry.lat),
              lng: Number(entry.lng),
              score: entry.category === 'safe' ? 1 : entry.category === 'normal' ? 3 : 5,
              createdAt: entry.createdAt || new Date().toISOString(),
              source: 'legacy-import'
            }))
            .filter((entry) => Number.isFinite(entry.lat) && Number.isFinite(entry.lng));
        }
      } catch {}
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(seeded, null, 2), 'utf8');
  }

  antiAbuseSecret = String(process.env.ANTI_ABUSE_SECRET || '').trim();
  if (!antiAbuseSecret && fs.existsSync(ANTI_ABUSE_SECRET_FILE)) {
    antiAbuseSecret = fs.readFileSync(ANTI_ABUSE_SECRET_FILE, 'utf8').trim();
  }
  if (!antiAbuseSecret) {
    antiAbuseSecret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(ANTI_ABUSE_SECRET_FILE, `${antiAbuseSecret}\n`, { mode: 0o600 });
  }

  createBackup(DATA_DIR, { daily: true });
  repository = new SnapshotRepository(DATABASE_FILE, () => {
    let seed;
    try {
      seed = normalizeStore({ ...defaultStore(), ...JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) });
      delete seed.__dirty;
    } catch (error) {
      throw new Error(`JSON-Migration fehlgeschlagen: ${error.message}`);
    }
    return seed;
  }, STORAGE_CONFIG);
}

async function readStore() {
  try {
    const row = await repository.read();
    const original = JSON.stringify(row.payload);
    const store = normalizeStore({ ...defaultStore(), ...row.payload });
    Object.defineProperty(store, storeRevision, { value: row.revision, writable: true });
    Object.defineProperty(store, storeOriginal, { value: original, writable: true });
    if (store.__dirty) {
      delete store.__dirty;
      await writeStore(store);
    }
    return store;
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new Error(`Persistenz konnte nicht gelesen werden: ${error.message}`);
  }
}

async function writeStore(store) {
  const json = JSON.stringify(store);
  if (store[storeOriginal] === json) return;
  store[storeRevision] = await repository.write(store, store[storeRevision]);
  store[storeOriginal] = json;
}

function alertAuditTtlForRole(role) {
  return role === 'company' ? COMPANY_ALERT_AUDIT_TTL_MS : PRIVATE_ALERT_AUDIT_TTL_MS;
}

function retentionUntilForAlert(createdAt, role) {
  return new Date(new Date(createdAt).getTime() + alertAuditTtlForRole(role)).toISOString();
}

function anonymizedAlert(entry) {
  return {
    id: entry.id,
    lat: entry.lat,
    lng: entry.lng,
    score: 6,
    alertType: entry.alertType || 'general',
    note: '',
    createdAt: entry.createdAt || new Date().toISOString(),
    source: 'registered_alert_anonymized'
  };
}

function buildAlertAudit({ alertId, createdAt, lat, lng, alertType, note, user, company }) {
  return {
    id: `audit-${alertId}`,
    alertId,
    createdAt,
    retentionUntil: retentionUntilForAlert(createdAt, user.role),
    lat,
    lng,
    alertType: alertType || 'general',
    note: note || '',
    reporter: {
      id: user.id,
      name: user.name,
      role: user.role,
      companyId: user.companyId,
      companyName: user.companyName
    },
    companyLogo: company
      ? {
          text: company.logoText,
          color: company.color,
          name: company.name
        }
      : null
  };
}

function auditFromAlert(entry) {
  if (!entry.reporter) return null;
  return {
    id: `audit-${entry.id}`,
    alertId: entry.id,
    createdAt: entry.createdAt || new Date().toISOString(),
    retentionUntil: retentionUntilForAlert(entry.createdAt || new Date().toISOString(), entry.reporter.role),
    lat: entry.lat,
    lng: entry.lng,
    alertType: entry.alertType || 'general',
    note: entry.note || '',
    reporter: entry.reporter,
    companyLogo: entry.companyLogo || null
  };
}

function normalizeStore(store) {
  let changed = false;
  store.alertAudits = Array.isArray(store.alertAudits) ? store.alertAudits : [];
  store.securityEvents = Array.isArray(store.securityEvents) ? store.securityEvents : [];
  store.moderationReports = Array.isArray(store.moderationReports) ? store.moderationReports : [];
  const migratedAudits = [];
  store.alerts = (store.alerts || []).map((entry) => {
    const audit = auditFromAlert(entry);
    if (audit && !store.alertAudits.some((existing) => existing.alertId === audit.alertId)) {
      migratedAudits.push(audit);
      changed = true;
    }
    return anonymizedAlert(entry);
  });
  store.alertAudits = [...store.alertAudits, ...migratedAudits];
  store.users = (store.users || []).map((user) => {
    const nextUser = {
      ...user,
      email: normalizeEmail(user.email),
      newsletterOptIn: Boolean(user.newsletterOptIn),
      newsletterOptInAt: user.newsletterOptInAt || null,
      newsletterStatus: user.newsletterStatus || (user.newsletterOptIn ? 'confirmed' : 'none'),
      newsletterRequestedAt: user.newsletterRequestedAt || null,
      newsletterConfirmedAt: user.newsletterConfirmedAt || user.newsletterOptInAt || null,
      newsletterTokenHash: user.newsletterTokenHash || null,
      newsletterDeliveryState: user.newsletterDeliveryState || null,
      createdAt: user.createdAt || null,
      registrationSource: user.registrationSource || 'admin'
    };
    if (nextUser.newsletterOptIn && !nextUser.newsletterOptInAt) {
      nextUser.newsletterOptInAt = nextUser.createdAt || new Date().toISOString();
      changed = true;
    }
    if (nextUser.newsletterStatus === 'confirmed' && !nextUser.newsletterConfirmedAt) {
      nextUser.newsletterConfirmedAt = nextUser.newsletterOptInAt || nextUser.createdAt || new Date().toISOString();
      changed = true;
    }
    if (!nextUser.pin || isStoredPinHash(nextUser.pin)) return nextUser;
    changed = true;
    return {
      ...nextUser,
      pin: hashPin(nextUser.pin)
    };
  });
  pruneStore(store);
  if (changed) {
    store.__dirty = true;
  }
  return store;
}

function allowedOriginForRequest(res) {
  const origin = String(res?.__originHeader || '').trim();
  if (!origin) return '';
  return ALLOWED_ORIGINS.has(origin) ? origin : '';
}

function contentSecurityPolicy(scriptHashes = []) {
  const scripts = ["'self'", ...scriptHashes.map((hash) => `'sha256-${hash}'`)].join(' ');
  return [
    "default-src 'self'",
    `script-src ${scripts}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://*.tile.openstreetmap.org",
    "connect-src 'self' https://nominatim.openstreetmap.org https://overpass-api.de",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests"
  ].join('; ');
}

function inlineScriptHashes(content) {
  const hashes = [];
  const html = Buffer.isBuffer(content) ? content.toString('utf8') : String(content || '');
  const pattern = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = pattern.exec(html))) {
    if (!match[1].trim()) continue;
    hashes.push(crypto.createHash('sha256').update(match[1]).digest('base64'));
  }
  return hashes;
}

function responseSecurityHeaders(res, contentType, scriptHashes = []) {
  const headers = {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'geolocation=(self)',
    'Content-Security-Policy': contentSecurityPolicy(scriptHashes),
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin'
  };
  if (IS_PRODUCTION && res.__isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  const allowedOrigin = allowedOriginForRequest(res);
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    headers.Vary = 'Origin';
  }
  return headers;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, responseSecurityHeaders(res, 'application/json; charset=utf-8'));
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, payload, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, responseSecurityHeaders(res, contentType));
  res.end(payload);
}

function validateMutationRequest(req, res) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return true;
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site') {
    sendJson(res, 403, { error: 'Website-übergreifende Änderungen sind nicht erlaubt.' });
    return false;
  }

  const origin = String(req.headers.origin || '').trim();
  if (origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {}
    const requestHost = String(req.headers.host || '').trim();
    if (!originHost || (originHost !== requestHost && !ALLOWED_ORIGINS.has(origin))) {
      sendJson(res, 403, { error: 'Ursprung der Anfrage ist nicht freigegeben.' });
      return false;
    }
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.startsWith('application/json')) {
    sendJson(res, 415, { error: 'Änderungen benötigen application/json.' });
    return false;
  }
  return true;
}

function parseCookies(req) {
  return String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((cookies, part) => {
      const index = part.indexOf('=');
      if (index === -1) return cookies;
      cookies[decodeURIComponent(part.slice(0, index))] = decodeURIComponent(part.slice(index + 1));
      return cookies;
    }, {});
}

function deviceSignature(deviceId) {
  return crypto.createHmac('sha256', antiAbuseSecret).update(deviceId).digest('base64url');
}

function validDeviceId(value) {
  const [deviceId = '', signature = ''] = String(value || '').split('.');
  if (!/^[a-f0-9]{32}$/.test(deviceId) || !signature) return '';
  const expected = deviceSignature(deviceId);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) return '';
  return crypto.timingSafeEqual(actualBuffer, expectedBuffer) ? deviceId : '';
}

function deviceCookie(req, deviceId) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  const value = `${deviceId}.${deviceSignature(deviceId)}`;
  return `${DEVICE_COOKIE}=${encodeURIComponent(value)}; Max-Age=${DEVICE_COOKIE_TTL_SECONDS}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

function anonymousDevice(req, res) {
  let deviceId = validDeviceId(parseCookies(req)[DEVICE_COOKIE]);
  let isNew = false;
  if (!deviceId) {
    deviceId = crypto.randomBytes(16).toString('hex');
    isNew = true;
    res.setHeader('Set-Cookie', deviceCookie(req, deviceId));
  }
  return {
    hash: makeHash(`${ANTI_SPAM_SALT}|device|${deviceId}`),
    isNew
  };
}

function signTestAccess(expires) {
  return crypto.createHmac('sha256', antiAbuseSecret)
    .update(`test-access:${expires}:${TEST_ACCESS_CODE}`).digest('base64url');
}

function hasTestAccess(req) {
  if (!TEST_ACCESS_CODE) return true;
  const token = parseCookies(req)[TEST_ACCESS_COOKIE] || '';
  const match = /^(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match || Number(match[1]) <= Date.now()) return false;
  return crypto.timingSafeEqual(Buffer.from(match[2]), Buffer.from(signTestAccess(match[1])));
}

function testAccessCookie(req) {
  const secure = IS_PRODUCTION || req.socket.encrypted || (TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https') ? '; Secure' : '';
  const expires = Date.now() + TEST_ACCESS_TTL_MS;
  return `${TEST_ACCESS_COOKIE}=${expires}.${signTestAccess(expires)}; Max-Age=${Math.floor(TEST_ACCESS_TTL_MS / 1000)}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

function wantsHtml(req, url) {
  if (url.pathname === '/' || url.pathname.endsWith('.html')) return true;
  return String(req.headers.accept || '').includes('text/html');
}

function sendTestAccessPage(res) {
  const page = `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>sicherodernicht Testzugang</title>
  <meta name="robots" content="noindex,nofollow" />
  <style>
    * { box-sizing: border-box; min-width: 0; }
    :root { color-scheme: light; font-family: "Avenir Next", "Segoe UI", sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: radial-gradient(circle at 20% 10%, #d9f99d 0, transparent 28%), linear-gradient(135deg, #eff6ff, #fff7ed 58%, #ecfeff); color: #12201a; }
    main { width: min(92vw, 440px); padding: 30px; border-radius: 30px; background: rgba(255,255,255,.82); box-shadow: 0 24px 80px rgba(15, 23, 42, .16); border: 1px solid rgba(255,255,255,.85); backdrop-filter: blur(18px); }
    h1 { margin: 0 0 10px; font-size: clamp(1.6rem, 8vw, 2.6rem); letter-spacing: -.06em; color:#155f50; }
    p { margin: 0 0 22px; color: #475569; line-height: 1.5; }
    label { display: grid; gap: 8px; font-weight: 800; color: #1f2937; }
    input { min-height: 50px; border: 1px solid #cbd5e1; border-radius: 16px; padding: 0 16px; font-size: 1.05rem; background: #fff; }
    button { width: 100%; min-height: 52px; margin-top: 14px; border: 0; border-radius: 17px; background: linear-gradient(135deg, #0f766e, #2563eb); color: white; font-weight: 900; font-size: 1rem; cursor: pointer; box-shadow: 0 14px 28px rgba(37,99,235,.2); }
    button:active { transform: translateY(1px) scale(.99); }
    .error { min-height: 22px; margin-top: 12px; color: #b91c1c; font-weight: 800; }
    .hint { margin-top: 18px; font-size: .9rem; color: #64748b; }
  </style>
</head>
<body>
  <main>
    <h1>sicherodernicht</h1>
    <p>Willkommen zur Testversion. Gib dein Testpasswort ein, um die Karte zu öffnen.</p>
    <form id="testAccessForm">
      <label>Testpasswort
        <input id="testCode" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required />
      </label>
      <button type="submit">Testzugang öffnen</button>
      <div id="error" class="error" role="status"></div>
    </form>
    <p class="hint">Der Zugang bleibt in diesem Browser bis zu 14 Tage aktiv.</p>
  </main>
  <script>
    document.getElementById('testAccessForm').addEventListener('submit', function (event) {
      event.preventDefault();
      var error = document.getElementById('error');
      var code = document.getElementById('testCode').value.trim();
      var request = new XMLHttpRequest();
      error.textContent = '';
      request.open('POST', '/api/test-access', true);
      request.setRequestHeader('Content-Type', 'application/json');
      request.onreadystatechange = function () {
        if (request.readyState !== 4) return;
        if (request.status >= 200 && request.status < 300) {
          window.location.reload();
          return;
        }
        error.textContent = request.status === 401 ? 'Das Testpasswort stimmt nicht.'
          : request.status === 429 ? 'Zu viele Versuche. Bitte später erneut versuchen.'
          : 'Verbindung fehlgeschlagen. Bitte erneut versuchen.';
      };
      request.onerror = function () {
        error.textContent = 'Verbindung fehlgeschlagen.';
      };
      request.send(JSON.stringify({ code: code }));
    });
  </script>
</body>
</html>`;
  res.writeHead(200, responseSecurityHeaders(res, 'text/html; charset=utf-8', inlineScriptHashes(page)));
  res.end(page);
}

async function handleTestAccess(req, res) {
  try {
    const ip = clientIp(req);
    const now = Date.now();
    const attempt = testAccessAttempts.get(ip);
    if (attempt && attempt.blockedUntil > now) {
      sendJson(res, 429, {
        error: 'Zu viele Testcode-Versuche. Bitte spaeter erneut versuchen.',
        retryAfterMinutes: Math.max(1, Math.ceil((attempt.blockedUntil - now) / 60000))
      });
      return;
    }
    const parsed = JSON.parse((await readBody(req)) || '{}');
    const code = String(parsed.code || '').trim();
    if (!TEST_ACCESS_CODE || code !== TEST_ACCESS_CODE) {
      const failures = attempt && now - attempt.startedAt < LOGIN_ATTEMPT_WINDOW_MS ? attempt.failures + 1 : 1;
      testAccessAttempts.set(ip, {
        failures,
        startedAt: failures === 1 ? now : attempt.startedAt,
        blockedUntil: failures >= TEST_ACCESS_MAX_FAILURES ? now + LOGIN_BLOCK_MS : 0
      });
      sendJson(res, 401, { error: 'Testcode stimmt nicht' });
      return;
    }
    testAccessAttempts.delete(ip);
    res.writeHead(200, {
      ...responseSecurityHeaders(res, 'application/json; charset=utf-8'),
      'Set-Cookie': testAccessCookie(req)
    });
    res.end(JSON.stringify({ ok: true }));
  } catch (error) {
    if (error instanceof StorageError) throw error;
    sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Body too large'));
        req.socket.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function serveStatic(req, res) {
  const pathname = req.url.split('?')[0] || '/';
  const requestPath = pathname === '/'
    ? '/index.html'
    : pathname.endsWith('/')
      ? `${pathname}index.html`
      : pathname;
  const safePath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const absolutePath = path.join(PUBLIC_DIR, safePath);

  if (!absolutePath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  fs.readFile(absolutePath, (err, content) => {
    if (err) {
      sendText(res, 404, 'Not Found');
      return;
    }

    const ext = path.extname(absolutePath).toLowerCase();
    const types = {
      '.css': 'text/css; charset=utf-8',
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
      '.png': 'image/png',
      '.svg': 'image/svg+xml'
    };

    const hashes = ext === '.html' ? inlineScriptHashes(content) : [];
    res.writeHead(200, responseSecurityHeaders(res, types[ext] || 'application/octet-stream', hashes));
    res.end(content);
  });
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const latDiff = toRad(lat2 - lat1);
  const lngDiff = toRad(lng2 - lng1);
  const a =
    Math.sin(latDiff / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(lngDiff / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function roundCoord(value) {
  return Math.round(value * 100000) / 100000;
}

function snapToGrid(lat, lng) {
  const latStep = 100 / 111320;
  const lngStep = 100 / (111320 * Math.cos((lat * Math.PI) / 180) || 1);
  const snappedLat = Math.round(lat / latStep) * latStep;
  const snappedLng = Math.round(lng / lngStep) * lngStep;
  return {
    lat: roundCoord(snappedLat),
    lng: roundCoord(snappedLng)
  };
}

function cellIdFor(lat, lng) {
  const cell = snapToGrid(lat, lng);
  return `${cell.lat.toFixed(4)}:${cell.lng.toFixed(4)}`;
}

function isFiniteLatLng(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function pruneStore(store) {
  const now = Date.now();
  archiveIncidents(store, now, incidentExpiry);
  store.ratings = (Array.isArray(store.ratings) ? store.ratings : []).filter((entry) => now - new Date(entry.createdAt).getTime() <= PUBLIC_RATING_TTL_MS);
  store.funReports = (Array.isArray(store.funReports) ? store.funReports : []).filter((entry) => now - new Date(entry.createdAt).getTime() <= FUN_REPORT_TTL_MS);
  store.alerts = (Array.isArray(store.alerts) ? store.alerts : []).filter((entry) => now - new Date(entry.createdAt).getTime() <= ALERT_TTL_MS);
  store.sessions = (Array.isArray(store.sessions) ? store.sessions : []).filter((session) => now - new Date(session.createdAt).getTime() <= TOKEN_TTL_MS);
  store.adminSessions = (store.adminSessions || []).filter((session) => now - new Date(session.createdAt).getTime() <= TOKEN_TTL_MS);
  store.cooldowns = store.cooldowns.filter((entry) => cooldownExpiresAt(entry) > now);
  store.securityEvents = (store.securityEvents || []).filter((entry) => now - new Date(entry.createdAt).getTime() <= SECURITY_EVENT_TTL_MS);
  store.moderationReports = (store.moderationReports || []).filter((entry) =>
    now - Date.parse(entry.createdAt) <= (entry.kind === 'incident' ? 86400000 : MODERATION_REPORT_TTL_MS));
  store.alertAudits = (store.alertAudits || []).filter((entry) => {
    const retentionUntil = entry.retentionUntil ? new Date(entry.retentionUntil).getTime() : 0;
    return retentionUntil && retentionUntil >= now;
  });
  store.users = (Array.isArray(store.users) ? store.users : []).map((user) => {
    if (user.role !== 'company' && user.lastKnownLocation) {
      return { ...user, lastKnownLocation: null };
    }
    const lastSeen = user.lastKnownLocation ? new Date(user.lastKnownLocation.updatedAt).getTime() : 0;
    if (lastSeen && now - lastSeen > COMPANY_LOCATION_TTL_MS) {
      return { ...user, lastKnownLocation: null };
    }
    return user;
  });
}

function aggregateRatings(ratings) {
  const buckets = new Map();

  ratings.forEach((entry) => {
    const bucket = buckets.get(entry.cellId) || {
      cellId: entry.cellId,
      lat: entry.lat,
      lng: entry.lng,
      count: 0,
      scoreSum: 0,
      scoreCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      lastReportAt: entry.createdAt
    };

    bucket.count += 1;
    bucket.scoreSum += entry.score;
    if (PUBLIC_SCORES.includes(Number(entry.score))) {
      bucket.scoreCounts[Number(entry.score)] += 1;
    }
    if (new Date(entry.createdAt).getTime() > new Date(bucket.lastReportAt).getTime()) {
      bucket.lastReportAt = entry.createdAt;
    }
    buckets.set(entry.cellId, bucket);
  });

  return [...buckets.values()].map((bucket) => {
    const averageScore = bucket.scoreSum / bucket.count;
    return {
      ...bucket,
      averageScore: Number(averageScore.toFixed(2)),
      band: bandForScore(averageScore)
    };
  });
}

function cautiousAverage(scoreSum, count) {
  if (!count) return 3;
  const neutralPriorWeight = Math.max(0, 3 - count / 3);
  return (scoreSum + 3 * neutralPriorWeight) / (count + neutralPriorWeight);
}

function aggregateNearbyRatings(ratings, radiusMeters = PUBLIC_CLUSTER_RADIUS_METERS) {
  const remaining = ratings
    .filter((entry) => isFiniteLatLng(Number(entry.lat), Number(entry.lng)) && PUBLIC_SCORES.includes(Number(entry.score)))
    .slice()
    .sort((a, b) => String(a.id || a.cellId).localeCompare(String(b.id || b.cellId)));
  const clusters = [];

  while (remaining.length) {
    const bestSeed = remaining[0];
    const bestMembers = remaining.filter((entry) => haversineMeters(bestSeed.lat, bestSeed.lng, entry.lat, entry.lng) <= radiusMeters);

    const memberIds = new Set(bestMembers.map((entry) => entry.id));
    const scoreCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let scoreSum = 0;
    let latSum = 0;
    let lngSum = 0;
    let lastReportAt = bestMembers[0].createdAt;
    bestMembers.forEach((entry) => {
      const score = Number(entry.score);
      scoreCounts[score] += 1;
      scoreSum += score;
      latSum += Number(entry.lat);
      lngSum += Number(entry.lng);
      if (new Date(entry.createdAt) > new Date(lastReportAt)) lastReportAt = entry.createdAt;
    });
    const center = snapToGrid(latSum / bestMembers.length, lngSum / bestMembers.length);
    const rawAverageScore = scoreSum / bestMembers.length;
    const averageScore = cautiousAverage(scoreSum, bestMembers.length);
    const independentCount = new Set(bestMembers.map(independentRatingKey)).size;
    clusters.push({
      cellId: bestSeed.cellId,
      sourceCellIds: [...new Set(bestMembers.map((entry) => entry.cellId))],
      lat: center.lat,
      lng: center.lng,
      count: bestMembers.length,
      independentCount,
      scoreSum,
      scoreCounts,
      lastReportAt,
      averageScore: Number(averageScore.toFixed(2)),
      rawAverageScore: Number(rawAverageScore.toFixed(2)),
      band: bandForScore(averageScore),
      radiusMeters,
      isDemo: bestMembers.every((entry) => entry.source === 'demo')
    });

    for (let index = remaining.length - 1; index >= 0; index -= 1) {
      if (memberIds.has(remaining[index].id)) remaining.splice(index, 1);
    }
  }

  return clusters;
}

function demoRatings() {
  const now = Date.now();
  const clusters = [
    { id: 'demo-museum', lat: 52.5169, lng: 13.4010, scores: [1, 1, 1, 2, 1, 2, 1, 1] },
    { id: 'demo-park', lat: 52.5148, lng: 13.3697, scores: [1, 2, 2, 2, 1, 2, 2] },
    { id: 'demo-center', lat: 52.5218, lng: 13.4133, scores: [2, 2, 3, 2, 3, 2, 2, 3, 2] },
    { id: 'demo-east', lat: 52.5108, lng: 13.4428, scores: [3, 3, 4, 3, 3, 4] },
    { id: 'demo-west', lat: 52.5195, lng: 13.3326, scores: [2, 3, 3, 2, 3, 3, 2] }
  ];

  return clusters.flatMap((cluster, clusterIndex) => cluster.scores.map((score, index) => {
    const northMeters = ((index % 3) - 1) * 22;
    const eastMeters = ((Math.floor(index / 3) % 3) - 1) * 19;
    const lat = cluster.lat + northMeters / 111320;
    const lng = cluster.lng + eastMeters / (111320 * Math.cos((cluster.lat * Math.PI) / 180));
    const ageHours = index < 3 ? index + clusterIndex * 2 + 1 : 28 + index * 17 + clusterIndex * 11;
    return {
      id: `${cluster.id}-${index}`,
      cellId: cellIdFor(lat, lng),
      lat,
      lng,
      score,
      createdAt: new Date(now - ageHours * 60 * 60 * 1000).toISOString(),
      source: 'demo',
      reviewStatus: 'accepted',
      deviceHash: `demo-device-${clusterIndex}-${index}`
    };
  }));
}

function publicExperienceRatings(store) {
  const realRatings = acceptedRatings(store);
  const publishedRealCells = aggregateNearbyRatings(realRatings)
    .filter((cell) => cell.independentCount >= PUBLIC_CELL_MIN_RATINGS);
  const useDemoData = DEMO_MODE && publishedRealCells.length === 0;
  return {
    ratings: useDemoData ? demoRatings() : realRatings,
    demoMode: useDemoData
  };
}

function aggregatePublicFunReports(funReports) {
  const groups = new Map();
  (funReports || []).filter((entry) => entry.isVisible !== false).forEach((entry) => {
    const cellId = cellIdFor(Number(entry.lat), Number(entry.lng));
    const key = `${cellId}:${entry.tag}`;
    const group = groups.get(key) || { id: `fun-group-${key}`, cellId, tag: entry.tag, latSum: 0, lngSum: 0, count: 0, createdAt: entry.createdAt };
    group.latSum += Number(entry.lat);
    group.lngSum += Number(entry.lng);
    group.count += 1;
    if (new Date(entry.createdAt) > new Date(group.createdAt)) group.createdAt = entry.createdAt;
    groups.set(key, group);
  });
  return [...groups.values()]
    .filter((group) => group.count >= PUBLIC_CELL_MIN_RATINGS)
    .map((group) => {
      const center = snapToGrid(group.latSum / group.count, group.lngSum / group.count);
      return { id: group.id, cellId: group.cellId, tag: group.tag, lat: center.lat, lng: center.lng, count: group.count, createdAt: group.createdAt, aggregated: true };
    });
}

function bandForScore(score) {
  if (score <= 1.5) return 'excellent';
  if (score <= 2.5) return 'good';
  if (score <= 3.5) return 'okay';
  if (score <= 4.5) return 'risky';
  return 'danger';
}

function labelForScore(score, language = 'de') {
  const labels = {
    de: {
      1: 'Sehr gut und sicher',
      2: 'Gut',
      3: 'Neutral',
      4: 'Eher schlecht',
      5: 'Sehr schlecht und unsicher',
      6: 'Alarmmeldung'
    },
    en: {
      1: 'Very good and safe',
      2: 'Good',
      3: 'Neutral',
      4: 'Rather poor',
      5: 'Very poor and unsafe',
      6: 'Alert'
    }
  };
  return labels[language]?.[score] || labels.de[score];
}

function averageScore(ratings) {
  if (!ratings.length) return null;
  return Number((ratings.reduce((sum, entry) => sum + entry.score, 0) / ratings.length).toFixed(2));
}

function findUserByToken(store, token) {
  if (!token) return null;
  const session = store.sessions.find((entry) => entry.token === token);
  if (!session) return null;
  const user = store.users.find((entry) => entry.id === session.userId);
  if (!user) return null;
  return { session, user };
}

function getBearerToken(req) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
}

function requestToken(req, url) {
  return getBearerToken(req);
}

function findAdminByToken(store, token) {
  if (!token) return null;
  const session = (store.adminSessions || []).find((entry) => entry.token === token);
  if (!session) return null;
  return { session, admin: { name: 'Administration', role: 'admin' } };
}

function requireAdmin(req, res, store) {
  const auth = findAdminByToken(store, getBearerToken(req));
  if (!auth) {
    sendJson(res, 401, { error: 'Admin-Login erforderlich' });
    return null;
  }
  return auth;
}

function createToken() {
  return crypto.randomBytes(24).toString('hex');
}

function makeHash(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function isStoredPinHash(value) {
  return /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/i.test(String(value || ''));
}

function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const digest = crypto.scryptSync(String(pin), salt, 64).toString('hex');
  return `scrypt$${salt}$${digest}`;
}

function verifyPin(pin, storedPin) {
  const provided = String(pin || '');
  const stored = String(storedPin || '');
  if (!stored) return false;
  if (!isStoredPinHash(stored)) {
    return stored === provided;
  }
  const [, salt, expectedHex] = stored.split('$');
  const actualHex = crypto.scryptSync(provided, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actualHex, 'hex'), Buffer.from(expectedHex, 'hex'));
}

function viewerFingerprint(req, cellId) {
  const ip = clientIp(req);
  const ua = req.headers['user-agent'] || 'unknown';
  const dateKey = new Date().toISOString().slice(0, 10);
  return makeHash(`${ANTI_SPAM_SALT}|${dateKey}|${cellId}|${ip}|${ua}`);
}

function requestFingerprint(req, scope, code = '') {
  const ip = clientIp(req);
  return makeHash(`${ANTI_SPAM_SALT}|${scope}|${ip}`);
}

function ratingFingerprint(scope, value) {
  return makeHash(`${ANTI_SPAM_SALT}|rating|${scope}|${value}`);
}

function recentRatingActivity(store, kind, fingerprint, windowMs) {
  const cutoff = Date.now() - windowMs;
  return store.cooldowns.filter((entry) =>
    entry.kind === kind &&
    entry.fingerprint === fingerprint &&
    new Date(entry.createdAt).getTime() >= cutoff
  );
}

function ratingLimit(store, kind, fingerprint, windowMs, maximum, label) {
  const entries = recentRatingActivity(store, kind, fingerprint, windowMs);
  if (entries.length < maximum) return null;
  const oldest = entries.reduce((candidate, entry) => (
    new Date(entry.createdAt).getTime() < new Date(candidate.createdAt).getTime() ? entry : candidate
  ));
  return {
    label,
    retryAfterMinutes: Math.max(1, Math.ceil((new Date(oldest.createdAt).getTime() + windowMs - Date.now()) / 60000))
  };
}

function ratingPatternSignals(store, deviceFingerprint, score, lat, lng) {
  const recent = recentRatingActivity(
    store,
    'public-rating-device',
    deviceFingerprint,
    PUBLIC_RATING_PATTERN_WINDOW_MS
  );
  if (!recent.length) return [];
  const signals = [];
  const sameScoreCount = recent.filter((entry) => Number(entry.score) === Number(score)).length;
  const distinctCells = new Set(recent.map((entry) => entry.cellId).filter(Boolean));
  if (sameScoreCount >= 3) signals.push('rapid-identical-series');
  if (distinctCells.size >= 4) signals.push('rapid-area-series');

  const latest = recent.reduce((candidate, entry) => (
    new Date(entry.createdAt).getTime() > new Date(candidate.createdAt).getTime() ? entry : candidate
  ));
  const elapsedMs = Date.now() - new Date(latest.createdAt).getTime();
  if (
    elapsedMs < 30 * 60 * 1000 &&
    isFiniteLatLng(Number(latest.lat), Number(latest.lng)) &&
    haversineMeters(Number(latest.lat), Number(latest.lng), lat, lng) > 50000
  ) {
    signals.push('implausible-travel');
  }
  return signals;
}

function acceptedRatings(store) {
  return store.ratings.filter((entry) => entry.reviewStatus !== 'held');
}

function independentRatingKey(entry) {
  return entry.deviceHash || `legacy:${entry.id || entry.cellId}:${entry.createdAt || ''}`;
}

function releaseCorroboratedRatings(store) {
  const accepted = acceptedRatings(store);
  let released = 0;
  store.ratings.forEach((held) => {
    if (held.reviewStatus !== 'held') return;
    const corroborators = accepted.filter((entry) =>
      independentRatingKey(entry) !== independentRatingKey(held) &&
      Math.abs(Number(entry.score) - Number(held.score)) <= 1 &&
      haversineMeters(Number(entry.lat), Number(entry.lng), Number(held.lat), Number(held.lng)) <= PUBLIC_CLUSTER_RADIUS_METERS
    );
    if (new Set(corroborators.map(independentRatingKey)).size < 2) return;
    held.reviewStatus = 'accepted';
    held.releasedAt = new Date().toISOString();
    held.releaseReason = 'independent-corroboration';
    accepted.push(held);
    released += 1;
  });
  return released;
}

function clientIp(req) {
  const direct = String(req.socket.remoteAddress || '0.0.0.0');
  if (!TRUST_PROXY) return direct;
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return net.isIP(forwarded) ? forwarded : direct;
}

function cooldownExpiresAt(entry) {
  if (entry && entry.expiresAt) {
    return new Date(entry.expiresAt).getTime();
  }
  if (entry && entry.createdAt) {
    return new Date(entry.createdAt).getTime() + PUBLIC_RATING_COOLDOWN_MS;
  }
  return 0;
}

function activeCooldownEntry(store, kind, fingerprint) {
  const now = Date.now();
  return store.cooldowns.find((entry) =>
    entry.kind === kind &&
    entry.fingerprint === fingerprint &&
    cooldownExpiresAt(entry) > now
  ) || null;
}

function recentCooldownCount(store, kind, fingerprint, windowMs) {
  const now = Date.now();
  return store.cooldowns.filter((entry) =>
    entry.kind === kind &&
    entry.fingerprint === fingerprint &&
    now - new Date(entry.createdAt).getTime() <= windowMs
  ).length;
}

function clearCooldowns(store, kinds, fingerprint) {
  const allowedKinds = new Set(kinds);
  store.cooldowns = store.cooldowns.filter((entry) =>
    !(allowedKinds.has(entry.kind) && entry.fingerprint === fingerprint)
  );
}

function pushCooldown(store, kind, fingerprint, ttlMs, extra = {}) {
  const now = Date.now();
  store.cooldowns.push({
    kind,
    fingerprint,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    ...extra
  });
}

function registerLoginFailure(store, scope, fingerprint) {
  const failureKind = `${scope}-failure`;
  const blockKind = `${scope}-block`;
  pushCooldown(store, failureKind, fingerprint, LOGIN_ATTEMPT_WINDOW_MS);
  const failures = recentCooldownCount(store, failureKind, fingerprint, LOGIN_ATTEMPT_WINDOW_MS);
  if (failures >= MAX_LOGIN_FAILURES) {
    clearCooldowns(store, [blockKind], fingerprint);
    pushCooldown(store, blockKind, fingerprint, LOGIN_BLOCK_MS);
    return {
      failures,
      remainingAttempts: 0,
      blocked: true,
      blockMs: LOGIN_BLOCK_MS
    };
  }
  return {
    failures,
    remainingAttempts: Math.max(0, MAX_LOGIN_FAILURES - failures),
    blocked: false,
    blockMs: 0
  };
}

function logSecurityEvent(store, payload) {
  store.securityEvents = store.securityEvents || [];
  store.securityEvents.push({
    id: `security-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    createdAt: new Date().toISOString(),
    ...payload
  });
}

function recentSecurityEvents(store, limit = 20) {
  return (store.securityEvents || [])
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
}

function updateUserLocation(store, userId, lat, lng) {
  const index = store.users.findIndex((entry) => entry.id === userId);
  if (index === -1 || !isFiniteLatLng(lat, lng)) return;

  store.users[index] = {
    ...store.users[index],
    lastKnownLocation: {
      lat: roundCoord(lat),
      lng: roundCoord(lng),
      updatedAt: new Date().toISOString()
    }
  };
}

function clearUserLocation(store, userId) {
  const index = store.users.findIndex((entry) => entry.id === userId);
  if (index === -1) return;
  store.users[index] = {
    ...store.users[index],
    lastKnownLocation: null
  };
}

function companySummary(store) {
  return store.companies.map((company) => ({
    id: company.id,
    name: company.name,
    color: company.color,
    logoText: company.logoText
  }));
}

function publicSummary(store, view) {
  const now = Date.now();
  const validView = ['today', 'week', 'month', 'year'].includes(view) ? view : 'year';
  const fromByView = {
    today: now - 24 * 60 * 60 * 1000,
    week: now - 7 * 24 * 60 * 60 * 1000,
    month: now - 30 * 24 * 60 * 60 * 1000,
    year: now - 365 * 24 * 60 * 60 * 1000
  };
  const from = fromByView[validView];
  const experience = publicExperienceRatings(store);
  const ratings = experience.ratings.filter((entry) => new Date(entry.createdAt).getTime() >= from);
  const cells = aggregateNearbyRatings(ratings).filter((cell) => cell.independentCount >= PUBLIC_CELL_MIN_RATINGS);
  const alerts = store.alerts.filter((entry) => new Date(entry.createdAt).getTime() >= now - PUBLIC_ALERT_VISIBILITY_MS);
  const funReports = aggregatePublicFunReports(store.funReports);
  return {
    cells,
    alerts,
    funReports,
    companies: companySummary(store),
    emergencyPlaces: store.emergencyPlaces,
    meta: {
      defaultView: 'year',
      requestedView: validView,
      ratingCount: ratings.length,
      averageScore: averageScore(ratings),
      demoMode: experience.demoMode
    }
  };
}

function areaDetails(store, lat, lng) {
  const now = Date.now();
  const oneYear = now - 365 * 24 * 60 * 60 * 1000;
  const sevenDays = now - 7 * 24 * 60 * 60 * 1000;
  const experience = publicExperienceRatings(store);
  const visibleRatings = experience.ratings;
  const nearby = visibleRatings.filter((entry) => haversineMeters(lat, lng, entry.lat, entry.lng) <= 100);
  const protectSmallGroups = (entries) => (
    new Set(entries.map(independentRatingKey)).size >= PUBLIC_CELL_MIN_RATINGS ? entries : []
  );
  const weekly = protectSmallGroups(nearby.filter((entry) => new Date(entry.createdAt).getTime() >= sevenDays));
  const yearly = protectSmallGroups(nearby.filter((entry) => new Date(entry.createdAt).getTime() >= oneYear));
  const allYearCells = aggregateNearbyRatings(visibleRatings.filter((entry) => new Date(entry.createdAt).getTime() >= oneYear));
  const excellent = allYearCells
    .filter((entry) => entry.independentCount >= PUBLIC_CELL_MIN_RATINGS && entry.averageScore <= 1.5)
    .sort((a, b) => haversineMeters(lat, lng, a.lat, a.lng) - haversineMeters(lat, lng, b.lat, b.lng))[0] || null;
  const nearestPoliceCandidate = [...store.emergencyPlaces]
    .filter((entry) => entry.kind === 'police')
    .sort((a, b) => haversineMeters(lat, lng, a.lat, a.lng) - haversineMeters(lat, lng, b.lat, b.lng))[0] || null;
  const nearestHospitalCandidate = [...store.emergencyPlaces]
    .filter((entry) => entry.kind === 'hospital')
    .sort((a, b) => haversineMeters(lat, lng, a.lat, a.lng) - haversineMeters(lat, lng, b.lat, b.lng))[0] || null;
  const nearestPolice = nearestPoliceCandidate && haversineMeters(lat, lng, nearestPoliceCandidate.lat, nearestPoliceCandidate.lng) <= 50000
    ? nearestPoliceCandidate
    : null;
  const nearestHospital = nearestHospitalCandidate && haversineMeters(lat, lng, nearestHospitalCandidate.lat, nearestHospitalCandidate.lng) <= 50000
    ? nearestHospitalCandidate
    : null;

  return {
    point: { lat: roundCoord(lat), lng: roundCoord(lng) },
    radiusMeters: 100,
    demoMode: experience.demoMode,
    year: {
      count: yearly.length,
      averageScore: averageScore(yearly),
      label: yearly.length ? labelForScore(Math.round(averageScore(yearly) || 3)) : 'Keine Daten'
    },
    today: {
      count: weekly.length,
      averageScore: averageScore(weekly),
      label: weekly.length ? labelForScore(Math.round(averageScore(weekly) || 3)) : 'Keine Daten'
    },
    nearestExcellent: excellent,
    nearestPolice,
    nearestHospital
  };
}

function searchPlaces(store, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];
  return store.places
    .filter((place) => place.label.toLowerCase().includes(normalized))
    .slice(0, 8);
}

function distanceMetersBetween(aLat, aLng, bLat, bLng) {
  const earthRadius = 6371000;
  const toRadians = (value) => (value * Math.PI) / 180;
  const dLat = toRadians(bLat - aLat);
  const dLng = toRadians(bLng - aLng);
  const lat1 = toRadians(aLat);
  const lat2 = toRadians(bLat);
  const haversine =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function shortLocationLabel(store, lat, lng) {
  const candidates = [
    ...store.emergencyPlaces.map((entry) => ({
      distance: distanceMetersBetween(lat, lng, entry.lat, entry.lng),
      label: String(entry.address || entry.name || '').split(',')[0].trim()
    })),
    ...store.places.map((entry) => ({
      distance: distanceMetersBetween(lat, lng, entry.lat, entry.lng),
      label: String(entry.label || '').split(',')[0].trim()
    }))
  ]
    .filter((entry) => entry.label)
    .sort((a, b) => a.distance - b.distance);

  if (candidates.length && candidates[0].distance <= 3000) {
    return candidates[0].label;
  }

  return `Bereich im 100-m-Radius`;
}

function aggregateTickerItems(store) {
  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const cutoff = startOfToday.getTime();
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };

  publicExperienceRatings(store).ratings.forEach((entry) => {
    const createdAt = new Date(entry.createdAt).getTime();
    if (createdAt >= cutoff && PUBLIC_SCORES.includes(entry.score)) {
      counts[entry.score] += 1;
    }
  });

  store.alerts.forEach((entry) => {
    const createdAt = new Date(entry.createdAt).getTime();
    if (createdAt >= cutoff) {
      counts[6] += 1;
    }
  });

  return [1, 2, 3, 4, 5, 6].map((score) => ({
    categoryType: 'summary',
    score,
    count: counts[score],
    isCritical: score >= 5,
    createdAt: new Date(now).toISOString()
  }));
}

function legendFilterData(store, score) {
  const now = Date.now();
  const oneYear = now - 365 * 24 * 60 * 60 * 1000;

  if (score === 6) {
    return {
      cells: [],
      alerts: store.alerts.filter((entry) => new Date(entry.createdAt).getTime() >= now - PUBLIC_ALERT_VISIBILITY_MS),
      funReports: [],
      companies: companySummary(store),
      emergencyPlaces: store.emergencyPlaces
    };
  }

  const yearlyCells = aggregateNearbyRatings(
    publicExperienceRatings(store).ratings.filter((entry) => new Date(entry.createdAt).getTime() >= oneYear)
  ).filter((cell) => cell.independentCount >= PUBLIC_CELL_MIN_RATINGS);
  const lower = score - 0.5;
  const upper = score + 0.5;

  return {
    cells: yearlyCells.filter((cell) => cell.averageScore >= lower && cell.averageScore < upper),
    alerts: [],
    funReports: [],
    companies: companySummary(store),
    emergencyPlaces: store.emergencyPlaces
  };
}

function exportScoreLabel(score) {
  const labels = {
    1: 'sehr_schoen_sicher',
    2: 'schoen_sicher',
    3: 'neutral',
    4: 'eher_schlecht',
    5: 'schlecht_unsicher',
    6: 'aktuelle_gefahr'
  };
  return labels[score] || 'unbekannt';
}

function exportAlertLabel(alertType) {
  const labels = {
    general: 'aktuelle_gefahr',
    gun: 'schusswaffe',
    knife: 'messer',
    violence: 'gewalt',
    mob: 'mob'
  };
  return labels[alertType] || alertType || 'unbekannt';
}

function exportRecords(store, type = 'all') {
  const publicRatings = store.ratings.map((entry) => ({
    dataset: 'anonymous_rating',
    id: entry.id,
    createdAt: entry.createdAt,
    cellId: entry.cellId,
    lat: entry.lat,
    lng: entry.lng,
    score: entry.score,
    category: exportScoreLabel(entry.score),
    source: entry.source || 'public',
    reviewStatus: entry.reviewStatus || 'accepted',
    anonymous: true,
    reporterId: '',
    reporterName: '',
    reporterRole: '',
    companyId: '',
    companyName: '',
    alertType: '',
    funTag: '',
    note: '',
    alertId: '',
    retentionUntil: ''
  }));

  const funReports = store.funReports.map((entry) => ({
    dataset: 'anonymous_fun_report',
    id: entry.id,
    createdAt: entry.createdAt,
    cellId: cellIdFor(entry.lat, entry.lng),
    lat: entry.lat,
    lng: entry.lng,
    score: '',
    category: entry.tag,
    source: 'public_fun',
    anonymous: true,
    reporterId: '',
    reporterName: '',
    reporterRole: '',
    companyId: '',
    companyName: '',
    alertType: '',
    funTag: entry.tag,
    note: '',
    alertId: '',
    retentionUntil: ''
  }));

  const registeredAlerts = store.alerts.map((entry) => ({
    dataset: 'registered_alert_anonymized',
    id: entry.id,
    createdAt: entry.createdAt,
    cellId: cellIdFor(entry.lat, entry.lng),
    lat: entry.lat,
    lng: entry.lng,
    score: 6,
    category: exportAlertLabel(entry.alertType),
    source: entry.source || 'registered_alert_anonymized',
    anonymous: true,
    reporterId: '',
    reporterName: '',
    reporterRole: '',
    companyId: '',
    companyName: '',
    alertType: entry.alertType || 'general',
    funTag: '',
    note: entry.note || '',
    alertId: '',
    retentionUntil: ''
  }));

  const alertAudits = (store.alertAudits || []).map((entry) => ({
    dataset: 'registered_alert_audit',
    id: entry.id,
    createdAt: entry.createdAt,
    cellId: cellIdFor(entry.lat, entry.lng),
    lat: entry.lat,
    lng: entry.lng,
    score: 6,
    category: exportAlertLabel(entry.alertType),
    source: 'registered_audit',
    anonymous: false,
    reporterId: entry.reporter?.id || '',
    reporterName: entry.reporter?.name || '',
    reporterRole: entry.reporter?.role || '',
    companyId: entry.reporter?.companyId || '',
    companyName: entry.reporter?.companyName || '',
    alertType: entry.alertType || 'general',
    funTag: '',
    note: entry.note || '',
    alertId: entry.alertId || '',
    retentionUntil: entry.retentionUntil || ''
  }));

  const newsletterContacts = store.users
    .filter((user) => user.role === 'private' && user.email && user.newsletterStatus === 'confirmed' && user.newsletterOptIn)
    .map((user) => ({
      dataset: 'newsletter_contact',
      id: user.id,
      createdAt: user.createdAt || '',
      cellId: '',
      lat: '',
      lng: '',
      score: '',
      category: 'newsletter',
      source: user.registrationSource || 'self-service',
      anonymous: false,
      reporterId: user.id,
      reporterName: user.name || '',
      reporterRole: user.role || '',
      companyId: '',
      companyName: '',
      alertType: '',
      funTag: '',
      note: '',
      alertId: '',
      retentionUntil: '',
      email: user.email || '',
      newsletterOptIn: true,
      newsletterOptInAt: user.newsletterOptInAt || '',
      newsletterStatus: user.newsletterStatus || 'confirmed',
      newsletterRequestedAt: user.newsletterRequestedAt || '',
      newsletterConfirmedAt: user.newsletterConfirmedAt || user.newsletterOptInAt || ''
    }));

  const recordsByType = {
    all: [...publicRatings, ...funReports, ...registeredAlerts],
    public: [...publicRatings, ...funReports],
    ratings: publicRatings,
    fun: funReports,
    registered: registeredAlerts,
    alerts: registeredAlerts,
    audit: alertAudits,
    alertAudits,
    newsletter: newsletterContacts
  };

  return recordsByType[type] || recordsByType.all;
}

function csvEscape(value) {
  const raw = String(value ?? '');
  const text = /^[=+\-@]/.test(raw.trimStart()) ? `'${raw}` : raw;
  if (/[",\n\r;]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function recordsToCsv(records) {
  const headers = [
    'dataset',
    'id',
    'createdAt',
    'cellId',
    'lat',
    'lng',
    'score',
    'category',
    'source',
    'reviewStatus',
    'anonymous',
    'reporterId',
    'reporterName',
    'reporterRole',
    'companyId',
    'companyName',
    'alertType',
    'funTag',
    'note',
    'alertId',
    'retentionUntil',
    'email',
    'newsletterOptIn',
    'newsletterOptInAt',
    'newsletterStatus',
    'newsletterRequestedAt',
    'newsletterConfirmedAt'
  ];
  const rows = records.map((record) => headers.map((header) => csvEscape(record[header])).join(';'));
  return [headers.join(';'), ...rows].join('\n');
}

function isLocalRequest(req) {
  const remote = req.socket.remoteAddress || '';
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote) || remote.endsWith('::1');
}

function normalizeIdPart(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function isValidManagedPin(pin) {
  return /^[0-9]{5}[a-zA-Z]{2}$/.test(String(pin || ''));
}

function normalizeLoginCode(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '');
}

function isValidLoginCode(code) {
  return /^[a-z0-9][a-z0-9_-]{2,23}$/.test(String(code || ''));
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function newsletterSenderConfigured() {
  return Boolean(NEWSLETTER_FROM_EMAIL && PUBLIC_BASE_URL);
}

function createNewsletterToken() {
  return crypto.randomBytes(24).toString('hex');
}

function hashNewsletterToken(token) {
  return makeHash(`newsletter|${String(token || '')}|${ANTI_SPAM_SALT}`);
}

function buildNewsletterConfirmationUrl(token) {
  if (!PUBLIC_BASE_URL || !token) return '';
  return `${PUBLIC_BASE_URL}/newsletter-bestaetigen.html?token=${encodeURIComponent(token)}`;
}

function applyNewsletterSelection({ existingUser = null, email = '', role = 'private', requestedOptIn = false, source = 'admin' }) {
  const cleanEmail = role === 'private' ? normalizeEmail(email) : '';
  const wantsNewsletter = role === 'private' && requestedOptIn === true && Boolean(cleanEmail);
  const now = new Date().toISOString();
  const next = {
    email: cleanEmail,
    newsletterOptIn: false,
    newsletterOptInAt: null,
    newsletterStatus: 'none',
    newsletterRequestedAt: null,
    newsletterConfirmedAt: null,
    newsletterTokenHash: null,
    newsletterDeliveryState: null,
    newsletterConfirmationUrl: ''
  };

  if (!wantsNewsletter) {
    return next;
  }

  if (source === 'self-service') {
    const token = createNewsletterToken();
    next.newsletterStatus = 'pending';
    next.newsletterRequestedAt = now;
    next.newsletterTokenHash = hashNewsletterToken(token);
    next.newsletterDeliveryState = newsletterSenderConfigured() ? 'ready_to_send' : 'awaiting_mail_setup';
    next.newsletterConfirmationUrl = buildNewsletterConfirmationUrl(token);
    return next;
  }

  next.newsletterOptIn = true;
  next.newsletterOptInAt = existingUser?.newsletterOptInAt || now;
  next.newsletterStatus = 'confirmed';
  next.newsletterRequestedAt = existingUser?.newsletterRequestedAt || now;
  next.newsletterConfirmedAt = existingUser?.newsletterConfirmedAt || existingUser?.newsletterOptInAt || now;
  next.newsletterDeliveryState = 'admin_confirmed';
  return next;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || ''));
}

function publicUserForAdmin(user) {
  return {
    id: user.id,
    code: user.code,
    role: user.role,
    name: user.name,
    companyId: user.companyId,
    companyName: user.companyName,
    email: user.email || '',
    newsletterOptIn: Boolean(user.newsletterOptIn),
    newsletterOptInAt: user.newsletterOptInAt || null,
    newsletterStatus: user.newsletterStatus || (user.newsletterOptIn ? 'confirmed' : 'none'),
    newsletterRequestedAt: user.newsletterRequestedAt || null,
    newsletterConfirmedAt: user.newsletterConfirmedAt || null,
    newsletterDeliveryState: user.newsletterDeliveryState || null,
    createdAt: user.createdAt || null,
    registrationSource: user.registrationSource || 'admin',
    lastKnownLocation: user.lastKnownLocation,
    hasPin: Boolean(user.pin)
  };
}

function adminPayload(store) {
  return {
    companies: store.companies,
    users: store.users.map(publicUserForAdmin),
    securityEvents: recentSecurityEvents(store),
    moderationReports: (store.moderationReports || [])
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  };
}

function analyticsSummary(store) {
  const oneYear = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const yearlyRatings = acceptedRatings(store).filter((entry) => new Date(entry.createdAt).getTime() >= oneYear);
  const cells = aggregateNearbyRatings(yearlyRatings);
  const funByCell = new Map();

  store.funReports.forEach((entry) => {
    const cellId = cellIdFor(entry.lat, entry.lng);
    const bucket = funByCell.get(cellId) || {
      cellId,
      lat: entry.lat,
      lng: entry.lng,
      count: 0,
      tags: {}
    };
    bucket.count += 1;
    bucket.tags[entry.tag] = (bucket.tags[entry.tag] || 0) + 1;
    funByCell.set(cellId, bucket);
  });

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      anonymousRatings: store.ratings.length,
      heldAnonymousRatings: store.ratings.filter((entry) => entry.reviewStatus === 'held').length,
      anonymousFunReports: store.funReports.length,
      registeredAlerts: store.alerts.length,
      temporaryAlertAudits: (store.alertAudits || []).length,
      recentSecurityEvents: recentSecurityEvents(store, 100).length,
      openModerationReports: (store.moderationReports || []).filter((entry) => entry.status === 'open').length,
      newsletterContacts: store.users.filter((user) => user.role === 'private' && user.email && user.newsletterStatus === 'confirmed' && user.newsletterOptIn).length
    },
    beautifulAreas: cells
      .filter((cell) => cell.averageScore <= 2)
      .sort((a, b) => b.count - a.count || a.averageScore - b.averageScore)
      .slice(0, 50),
    highLoadAreas: cells
      .filter((cell) => cell.averageScore >= 4)
      .sort((a, b) => b.averageScore - a.averageScore || b.count - a.count)
      .slice(0, 50),
    funHotspots: [...funByCell.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 50),
    registeredAlerts: store.alerts
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 200)
  };
}

ensureFiles();

async function handleRequest(req, res) {
  res.__originHeader = req.headers.origin || '';
  res.__isHttps = Boolean(req.socket.encrypted) || (TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https');

  if (req.method === 'OPTIONS') {
    const headers = responseSecurityHeaders(res, 'text/plain; charset=utf-8');
    if (headers['Access-Control-Allow-Origin']) {
      headers['Access-Control-Allow-Methods'] = 'GET,POST,OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    }
    res.writeHead(204, headers);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/public/')) {
    const publicPath = url.pathname.slice('/api/public'.length);
    const allowedPublicPaths = new Set([
      '/bootstrap', '/map-data', '/area', '/search', '/ticker',
      '/legend-filter', '/rate', '/fun', '/moderation-report', '/incident', '/warnings', '/weather'
    ]);
    if (!allowedPublicPaths.has(publicPath)) {
      sendJson(res, 404, { error: 'Oeffentlicher API-Endpunkt nicht vorhanden' });
      return;
    }
    res.__publicApi = true;
    url.pathname = `/api${publicPath}`;
  }
  if (url.pathname.startsWith('/api/security/')) {
    const securityPath = url.pathname.slice('/api/security'.length);
    const allowedSecurityPaths = new Set([
      '/bootstrap', '/map-data', '/area', '/search', '/ticker',
      '/legend-filter', '/rate', '/fun', '/auth/login', '/auth/logout',
      '/me', '/location', '/alert', '/company-feed'
    ]);
    if (!allowedSecurityPaths.has(securityPath)) {
      sendJson(res, 404, { error: 'Einsatz-API-Endpunkt nicht vorhanden' });
      return;
    }
    res.__securityApi = true;
    url.pathname = `/api${securityPath}`;
  }

  const legacyUserPaths = new Set([
    '/api/bootstrap', '/api/map-data', '/api/area', '/api/search', '/api/ticker',
    '/api/legend-filter', '/api/rate', '/api/fun', '/api/auth/login',
    '/api/auth/logout', '/api/auth/register', '/api/me', '/api/location',
    '/api/alert', '/api/company-feed', '/api/moderation-report'
  ]);
  if (legacyUserPaths.has(url.pathname) && !res.__publicApi && !res.__securityApi) {
    sendJson(res, 404, { error: 'Legacy-API deaktiviert. Bitte den vorgesehenen App-Endpunkt verwenden.' });
    return;
  }

  if (url.pathname.startsWith('/api/') && !validateMutationRequest(req, res)) return;

  if (url.pathname === '/healthz' && req.method === 'GET') {
    sendJson(res, 200, { status: 'ok' });
    return;
  }

  if (url.pathname === '/readyz' && req.method === 'GET') {
    try {
      await repository.health();
      sendJson(res, 200, { status: 'ready' });
    } catch {
      sendJson(res, 503, { status: 'not-ready' });
    }
    return;
  }

  if (url.pathname === '/api/test-access' && req.method === 'POST') {
    await handleTestAccess(req, res);
    return;
  }

  if (!hasTestAccess(req)) {
    if (wantsHtml(req, url)) {
      sendTestAccessPage(res);
      return;
    }
    sendJson(res, 403, { error: 'Testzugang erforderlich' });
    return;
  }

  // Die Oberfläche und Rechtsseiten bleiben auch bei einem Speicherausfall erreichbar.
  if (!url.pathname.startsWith('/api/')) {
    serveStatic(req, res);
    return;
  }
  if (res.__publicApi && url.pathname === '/api/weather' && req.method === 'GET') {
    sendJson(res,200,await readWeather());
    return;
  }
  const store = await readStore();
  pruneStore(store);

  if (url.pathname === '/api/admin/storage' && req.method === 'GET') {
    if (!requireAdmin(req, res, store)) return;
    sendJson(res, 200, await repository.describe());
    return;
  }

  if (res.__securityApi && url.pathname !== '/api/auth/login') {
    const auth = findUserByToken(store, getBearerToken(req));
    if (!auth) {
      sendJson(res, 401, { error: 'Firmen-Login erforderlich' });
      return;
    }
    if (auth.user.role !== 'company') {
      sendJson(res, 403, { error: 'Nur für freigeschaltete Sicherheitsdienste' });
      return;
    }
    res.__securityAuth = auth;
  }

  if (url.pathname === '/api/bootstrap' && req.method === 'GET') {
    const experience = publicExperienceRatings(store);
    await writeStore(store);
    sendJson(res, 200, {
      appName: 'sicherodernicht',
      defaultLanguage: 'de',
      demoMode: experience.demoMode,
      companies: res.__publicApi ? [] : companySummary(store),
      emergencyPlaces: store.emergencyPlaces
    });
    return;
  }

  if (res.__publicApi && url.pathname === '/api/warnings' && req.method === 'GET') {
    const now = Date.now();
    const warnings = store.moderationReports.filter(r => r.kind === 'incident' && r.status === 'approved' &&
      incidentExpiry(r) > now).map(r => ({
        lat:r.lat, lng:r.lng, createdAt:r.createdAt, expiresAt:new Date(incidentExpiry(r)).toISOString(),
        reviewedAt:r.reviewedAt, count:r.count || 1,
        source:'Community · Moderation', title:INCIDENT_TYPES.get(r.reason), category:r.reason
      }));
    await writeStore(store);
    sendJson(res, 200, {issuedAt:new Date(now).toISOString(), warnings,
      preliminary:earlyWarnings(store.moderationReports,now), history:publicHistory(store,now)});
    return;
  }

  if (res.__publicApi && url.pathname === '/api/incident' && req.method === 'POST') {
    let input;
    try { input = JSON.parse(await readBody(req)); } catch { input = null; }
    if (!input || !INCIDENT_TYPES.has(input.category) || input.witnessed !== true ||
        !isFiniteLatLng(input.lat,input.lng) || Math.abs(input.lat)>85 || Math.abs(input.lng)>179.99) {
      sendJson(res,400,{error:'Ort, Kategorie und eigene Beobachtung erforderlich.'});
      return;
    }
    const device = ratingFingerprint('incident',anonymousDevice(req,res).hash);
    const network = requestFingerprint(req,'incident');
    const hour = 3600000;
    const point = snapToGrid(input.lat,input.lng);
    const now = Date.now();
    const duplicate = store.cooldowns.some(r => r.kind === 'incident-device' && r.fingerprint === device &&
      r.category === input.category && haversineMeters(r.lat,r.lng,point.lat,point.lng)<200);
    const urgent = input.category==='emergency';
    const limited = urgent && store.cooldowns.some(r=>r.category==='emergency' &&
      ((r.kind==='incident-device' && r.fingerprint===device) ||
       (r.kind==='incident-network' && r.fingerprint===network && now-Date.parse(r.createdAt)<600000)));
    if (duplicate || limited || recentCooldownCount(store,'incident-device',device,hour)>=3 ||
        recentCooldownCount(store,'incident-network',network,hour)>=12 ||
        recentCooldownCount(store,'incident-device',device,60000)>0) {
      sendJson(res,429,{error:'Ähnlicher Hinweis liegt vor oder Meldelimit erreicht.'});
      return;
    }
    store.moderationReports.push({kind:'incident',id:crypto.randomUUID(),...point,reason:input.category,
      status:'open',createdAt:new Date(now).toISOString(),
      expiresAt:new Date(now + incidentHours[input.category]*hour).toISOString()});
    pushCooldown(store,'incident-device',device,hour,{...point,category:input.category});
    pushCooldown(store,'incident-network',network,hour,{category:input.category});
    await writeStore(store);
    sendJson(res,201,{pending:true,preliminary:urgent});
    return;
  }

  if (url.pathname === '/api/map-data' && req.method === 'GET') {
    const requested = url.searchParams.get('view') || 'year';
    const view = ['today', 'week', 'month', 'year'].includes(requested) ? requested : 'year';
    await writeStore(store);
    const summary = publicSummary(store, view);
    if (res.__publicApi) {
      summary.alerts = [];
      summary.companies = [];
    }
    sendJson(res, 200, summary);
    return;
  }

  if (url.pathname === '/api/area' && req.method === 'GET') {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    if (!isFiniteLatLng(lat, lng)) {
      sendJson(res, 400, { error: 'Ungultige Koordinaten' });
      return;
    }

    await writeStore(store);
    sendJson(res, 200, areaDetails(store, lat, lng));
    return;
  }

  if (url.pathname === '/api/search' && req.method === 'GET') {
    const q = url.searchParams.get('q') || '';
    sendJson(res, 200, { results: searchPlaces(store, q) });
    return;
  }

  if (url.pathname === '/api/ticker' && req.method === 'GET') {
    const items = aggregateTickerItems(store);
    await writeStore(store);
    sendJson(res, 200, { items });
    return;
  }

  if (url.pathname === '/api/legend-filter' && req.method === 'GET') {
    const score = Number(url.searchParams.get('score'));
    const allowedScores = res.__publicApi ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
    if (!allowedScores.includes(score)) {
      sendJson(res, 400, { error: 'Ungultige Kategorie' });
      return;
    }

    await writeStore(store);
    sendJson(res, 200, legendFilterData(store, score));
    return;
  }

  if (url.pathname === '/api/data/export' && req.method === 'GET') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const type = url.searchParams.get('type') || 'all';
    const format = url.searchParams.get('format') || 'json';
    const records = exportRecords(store, type);

    if (format === 'csv') {
      sendText(res, 200, recordsToCsv(records), 'text/csv; charset=utf-8');
      return;
    }

    sendJson(res, 200, {
      exportedAt: new Date().toISOString(),
      type,
      count: records.length,
      records
    });
    return;
  }

  if (url.pathname === '/api/data/summary' && req.method === 'GET') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    sendJson(res, 200, analyticsSummary(store));
    return;
  }

  if (url.pathname === '/api/admin/login' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const code = String(parsed.code || '').trim().toLowerCase();
      const pin = String(parsed.pin || '').trim();
      const fingerprint = requestFingerprint(req, 'admin-login', code);
      const existingBlock = activeCooldownEntry(store, 'admin-login-block', fingerprint);

      if (!ADMIN_CODE || !ADMIN_PIN) {
        sendJson(res, 503, { error: 'Admin-Zugang ist nicht konfiguriert' });
        return;
      }

      if (existingBlock) {
        logSecurityEvent(store, {
          kind: 'admin-login-blocked',
          level: 'warning',
          scope: 'admin',
          attemptedCode: code || '(leer)',
          message: 'Gesperrter Admin-Login erneut versucht'
        });
        await writeStore(store);
        sendJson(res, 429, {
          error: 'Zu viele Admin-Login-Versuche. Bitte spaeter erneut versuchen.',
          retryAfterMinutes: Math.max(1, Math.ceil((cooldownExpiresAt(existingBlock) - Date.now()) / 60000)),
          adminNotified: true
        });
        return;
      }

      if (code !== ADMIN_CODE || pin !== ADMIN_PIN) {
        const result = registerLoginFailure(store, 'admin-login', fingerprint);
        logSecurityEvent(store, {
          kind: result.blocked ? 'admin-login-block' : 'admin-login-failure',
          level: result.blocked ? 'critical' : 'warning',
          scope: 'admin',
          attemptedCode: code || '(leer)',
          remainingAttempts: result.remainingAttempts,
          message: result.blocked ? 'Admin-Login nach Fehlversuchen gesperrt' : 'Falsche Admin-Zugangsdaten eingegeben'
        });
        await writeStore(store);
        sendJson(res, result.blocked ? 429 : 401, {
          error: result.blocked ? 'Zu viele Admin-Login-Versuche. Bitte spaeter erneut versuchen.' : 'Admin-Code oder Admin-PIN ist falsch.',
          remainingAttempts: result.remainingAttempts,
          maxAttempts: MAX_LOGIN_FAILURES,
          retryAfterMinutes: result.blocked ? Math.max(1, Math.ceil(result.blockMs / 60000)) : undefined,
          adminNotified: true
        });
        return;
      }

      clearCooldowns(store, ['admin-login-failure', 'admin-login-block'], fingerprint);
      const token = createToken();
      store.adminSessions = store.adminSessions || [];
      store.adminSessions.push({
        token,
        createdAt: new Date().toISOString()
      });
      await writeStore(store);
      sendJson(res, 200, { token, admin: { name: 'Administration', role: 'admin' } });
    } catch {
      logSecurityEvent(store, {
        kind: 'admin-login-error',
        level: 'warning',
        scope: 'admin',
        message: 'Fehlerhafte Admin-Login-Anfrage'
      });
      await writeStore(store);
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/admin/logout' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const token = String(parsed.token || getBearerToken(req));
      store.adminSessions = (store.adminSessions || []).filter((entry) => entry.token !== token);
      await writeStore(store);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/admin/me' && req.method === 'GET') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;
    sendJson(res, 200, { admin: admin.admin });
    return;
  }

  if (url.pathname === '/api/admin/catalog' && req.method === 'GET') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    sendJson(res, 200, adminPayload(store));
    return;
  }

  if (url.pathname === '/api/admin/company' && req.method === 'POST') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const name = String(parsed.name || '').trim();
      const color = String(parsed.color || '#2563eb').trim();
      const logoText = String(parsed.logoText || '').trim().slice(0, 4).toUpperCase();
      const id = String(parsed.id || `company-${normalizeIdPart(name || Date.now())}`).trim();

      if (!name || !logoText || !/^#[0-9a-fA-F]{6}$/.test(color)) {
        sendJson(res, 400, { error: 'Firma braucht Name, Logo-Kurztext und gueltige Farbe' });
        return;
      }

      const company = { id, name, color, logoText };
      const index = store.companies.findIndex((entry) => entry.id === id);
      if (index === -1) {
        store.companies.push(company);
      } else {
        store.companies[index] = company;
        store.users = store.users.map((user) =>
          user.companyId === id ? { ...user, companyName: name } : user
        );
      }

      await writeStore(store);
      sendJson(res, 200, adminPayload(store));
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/admin/company' && req.method === 'DELETE') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const id = url.searchParams.get('id') || '';
    store.companies = store.companies.filter((company) => company.id !== id);
    store.users = store.users.map((user) =>
      user.companyId === id ? { ...user, role: 'private', companyId: null, companyName: null } : user
    );
    await writeStore(store);
    sendJson(res, 200, adminPayload(store));
    return;
  }

  if (url.pathname === '/api/admin/user' && req.method === 'POST') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const id = String(parsed.id || `u-${normalizeIdPart(parsed.role || 'user')}-${Date.now()}`).trim();
      const name = String(parsed.name || '').trim();
      const code = normalizeLoginCode(parsed.code);
      const pin = String(parsed.pin || '').trim();
      const role = parsed.role === 'company' ? 'company' : 'private';
      const companyId = role === 'company' ? String(parsed.companyId || '').trim() : null;
      const email = normalizeEmail(parsed.email);
      const newsletterOptIn = role === 'private' && parsed.newsletterOptIn === true && Boolean(email);
      const company = companyId ? store.companies.find((entry) => entry.id === companyId) || null : null;
      const existing = store.users.find((user) => user.id === id);

      if (!name || !isValidLoginCode(code) || (!existing && !isValidManagedPin(pin))) {
        sendJson(res, 400, { error: 'Nutzer braucht Name, Login-Code und bei Neuanlage eine PIN im Format 00000aa' });
        return;
      }
      if (existing && pin && !isValidManagedPin(pin)) {
        sendJson(res, 400, { error: 'Neue PIN muss im Format 00000aa angegeben werden' });
        return;
      }
      if (email && !isValidEmail(email)) {
        sendJson(res, 400, { error: 'E-Mail-Adresse ist ungueltig' });
        return;
      }
      if (role === 'company' && !company) {
        sendJson(res, 400, { error: 'Firmennutzer braucht eine vorhandene Firma' });
        return;
      }
      if (store.users.some((user) => user.code === code && user.id !== id)) {
        sendJson(res, 409, { error: 'Login-Code ist bereits vergeben' });
        return;
      }
      if (email && store.users.some((user) => normalizeEmail(user.email) === email && user.id !== id)) {
        sendJson(res, 409, { error: 'E-Mail-Adresse ist bereits vergeben' });
        return;
      }

      const newsletterFields = applyNewsletterSelection({
        existingUser: existing,
        email,
        role,
        requestedOptIn: newsletterOptIn,
        source: 'admin'
      });

      const user = {
        id,
        code,
        pin: pin ? hashPin(pin) : existing?.pin || '',
        role,
        name,
        email: newsletterFields.email,
        newsletterOptIn: newsletterFields.newsletterOptIn,
        newsletterOptInAt: newsletterFields.newsletterOptInAt,
        newsletterStatus: newsletterFields.newsletterStatus,
        newsletterRequestedAt: newsletterFields.newsletterRequestedAt,
        newsletterConfirmedAt: newsletterFields.newsletterConfirmedAt,
        newsletterTokenHash: newsletterFields.newsletterTokenHash,
        newsletterDeliveryState: newsletterFields.newsletterDeliveryState,
        createdAt: existing?.createdAt || new Date().toISOString(),
        registrationSource: existing?.registrationSource || 'admin',
        companyId: role === 'company' ? company.id : null,
        companyName: role === 'company' ? company.name : null,
        lastKnownLocation: existing?.lastKnownLocation || null
      };
      const index = store.users.findIndex((entry) => entry.id === id);
      if (index === -1) {
        store.users.push(user);
      } else {
        store.users[index] = user;
      }

      await writeStore(store);
      sendJson(res, 200, adminPayload(store));
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/admin/user' && req.method === 'DELETE') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;

    const id = url.searchParams.get('id') || '';
    store.users = store.users.filter((user) => user.id !== id);
    store.sessions = store.sessions.filter((session) => session.userId !== id);
    await writeStore(store);
    sendJson(res, 200, adminPayload(store));
    return;
  }

  if (url.pathname === '/api/admin/moderation' && req.method === 'POST') {
    const admin = requireAdmin(req, res, store);
    if (!admin) return;
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const id = String(parsed.id || '');
      const report = (store.moderationReports || []).find((entry) => entry.id === id);
      const incident = report?.kind === 'incident';
      const allowed = incident ? ['approved','rejected','resolved'] : ['open','resolved','rejected'];
      const status = allowed.includes(parsed.status) ? parsed.status : '';
      if (incident && status === 'approved' && (report.status !== 'open' || parsed.verified !== true ||
          Date.now() >= incidentExpiry(report))) {
        sendJson(res,400,{error:'Nur aktuelle, unabhängig geprüfte Hinweise freigeben.'});
        return;
      }
      if (!report || !status) {
        sendJson(res, 400, { error: 'Moderationsfall oder Status ungueltig' });
        return;
      }
      report.status = status;
      report.reviewedAt = new Date().toISOString();
      if (incident && status === 'approved') {
        const same = store.moderationReports.find(r => r !== report && r.kind === 'incident' &&
          r.status === 'approved' && r.reason === report.reason && incidentExpiry(r)>Date.now() &&
          haversineMeters(r.lat,r.lng,report.lat,report.lng)<200);
        if (same) {
          same.count = (same.count || 1) + 1;
          same.reviewedAt = report.reviewedAt;
          if (incidentExpiry(report) > incidentExpiry(same)) {
            same.expiresAt = report.expiresAt;
            same.createdAt = report.createdAt;
          }
          store.moderationReports = store.moderationReports.filter(r => r !== report);
        }
      }
      await writeStore(store);
      sendJson(res, 200, adminPayload(store));
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/rate' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      const score = Number(parsed.score);

      if (!isFiniteLatLng(lat, lng) || !PUBLIC_SCORES.includes(score)) {
        sendJson(res, 400, { error: 'Ungultige Bewertung' });
        return;
      }

      const snapped = snapToGrid(lat, lng);
      const cellId = cellIdFor(lat, lng);
      const device = anonymousDevice(req, res);
      const deviceFingerprint = device.hash;
      const ipFingerprint = requestFingerprint(req, 'public-rating-ip');
      const cellFingerprint = ratingFingerprint('cell', `${deviceFingerprint}|${cellId}`);
      const latestSameCell = activeCooldownEntry(store, 'public-rating-cell', cellFingerprint);

      if (latestSameCell) {
        sendJson(res, 429, {
          error: 'Zu viele Bewertungen in kurzer Zeit',
          reason: 'same-region-cooldown',
          retryAfterMinutes: Math.max(1, Math.ceil((cooldownExpiresAt(latestSameCell) - Date.now()) / 60000))
        });
        return;
      }

      const limit =
        ratingLimit(store, 'public-rating-device', deviceFingerprint, 60 * 60 * 1000, PUBLIC_RATING_DEVICE_HOURLY_LIMIT, 'device-hour') ||
        ratingLimit(store, 'public-rating-device', deviceFingerprint, 24 * 60 * 60 * 1000, PUBLIC_RATING_DEVICE_DAILY_LIMIT, 'device-day') ||
        ratingLimit(store, 'public-rating-ip', ipFingerprint, 60 * 60 * 1000, PUBLIC_RATING_IP_HOURLY_LIMIT, 'ip-hour') ||
        ratingLimit(store, 'public-rating-ip', ipFingerprint, 24 * 60 * 60 * 1000, PUBLIC_RATING_IP_DAILY_LIMIT, 'ip-day');
      if (limit) {
        sendJson(res, 429, {
          error: 'Bewertungslimit erreicht. Bitte versuche es spaeter erneut.',
          reason: limit.label,
          retryAfterMinutes: limit.retryAfterMinutes
        });
        return;
      }

      const patternSignals = ratingPatternSignals(store, deviceFingerprint, score, snapped.lat, snapped.lng);
      const reviewStatus = patternSignals.length ? 'held' : 'accepted';
      const createdAt = new Date().toISOString();

      store.ratings.push({
        id: `rating-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        cellId,
        lat: snapped.lat,
        lng: snapped.lng,
        score,
        createdAt,
        source: 'public',
        deviceHash: deviceFingerprint,
        reviewStatus,
        reviewSignals: patternSignals
      });
      pushCooldown(store, 'public-rating-cell', cellFingerprint, PUBLIC_RATING_COOLDOWN_MS, { cellId });
      pushCooldown(store, 'public-rating-device', deviceFingerprint, PUBLIC_RATING_ACTIVITY_TTL_MS, {
        cellId,
        lat: snapped.lat,
        lng: snapped.lng,
        score,
        reviewStatus
      });
      pushCooldown(store, 'public-rating-ip', ipFingerprint, PUBLIC_RATING_ACTIVITY_TTL_MS, { cellId });
      if (reviewStatus === 'held') {
        logSecurityEvent(store, {
          kind: 'public-rating-held',
          scope: 'public-rating',
          deviceFingerprint,
          cellId,
          signals: patternSignals
        });
      }
      const releasedRatings = releaseCorroboratedRatings(store);

      await writeStore(store);
      const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
      const currentCluster = aggregateNearbyRatings(
        acceptedRatings(store).filter((entry) => new Date(entry.createdAt).getTime() >= oneYearAgo)
      ).find((cluster) => cluster.sourceCellIds.includes(cellId));
      const independentCount = currentCluster ? currentCluster.independentCount : 0;
      sendJson(res, 201, {
        ok: true,
        cellId: currentCluster ? currentCluster.cellId : cellId,
        reviewStatus,
        published: reviewStatus === 'accepted' && independentCount >= PUBLIC_CELL_MIN_RATINGS,
        minimumRatings: PUBLIC_CELL_MIN_RATINGS,
        currentRatings: independentCount,
        releasedRatings,
        clusterRadiusMeters: PUBLIC_CLUSTER_RADIUS_METERS
      });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/moderation-report' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const cellId = String(parsed.cellId || '').trim().slice(0, 80);
      const reason = ['misleading', 'privacy', 'manipulation', 'other'].includes(parsed.reason)
        ? parsed.reason
        : 'other';
      if (!cellId || !store.ratings.some((entry) => entry.cellId === cellId)) {
        sendJson(res, 400, { error: 'Bewertungsregion nicht gefunden' });
        return;
      }
      const fingerprint = requestFingerprint(req, 'moderation-report', cellId);
      if (activeCooldownEntry(store, 'moderation-report', fingerprint)) {
        sendJson(res, 429, { error: 'Diese Region wurde bereits zur Prüfung gemeldet.' });
        return;
      }
      store.moderationReports.push({
        id: `moderation-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        cellId,
        reason,
        status: 'open',
        createdAt: new Date().toISOString()
      });
      pushCooldown(store, 'moderation-report', fingerprint, 1000 * 60 * 60 * 24, { cellId });
      await writeStore(store);
      sendJson(res, 201, { ok: true, message: 'Die Region wurde zur Moderationsprüfung vorgemerkt.' });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/fun' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      const tag = String(parsed.tag || '');

      if (!isFiniteLatLng(lat, lng) || !FUN_TAGS.includes(tag)) {
        sendJson(res, 400, { error: 'Ungultige Fun-Meldung' });
        return;
      }

      const snapped = snapToGrid(lat, lng);
      const cellId = cellIdFor(lat, lng);
      const fingerprint = viewerFingerprint(req, cellId);
      const latestFun = activeCooldownEntry(store, 'fun-report', fingerprint);

      if (latestFun) {
        sendJson(res, 429, {
          error: 'Bitte warte kurz, bevor du an diesem Ort erneut eine Fun-Meldung sendest.',
          retryAfterMinutes: Math.max(1, Math.ceil((cooldownExpiresAt(latestFun) - Date.now()) / 60000))
        });
        return;
      }

      store.funReports.push({
        id: `fun-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        lat: snapped.lat,
        lng: snapped.lng,
        tag,
        createdAt: new Date().toISOString(),
        isVisible: true
      });
      pushCooldown(store, 'fun-report', fingerprint, FUN_REPORT_COOLDOWN_MS, { cellId });
      await writeStore(store);
      sendJson(res, 201, { ok: true });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/auth/login' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const code = String(parsed.code || '').trim().toLowerCase();
      const pin = String(parsed.pin || '').trim();
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      const fingerprint = requestFingerprint(req, 'user-login', code);
      const existingBlock = activeCooldownEntry(store, 'user-login-block', fingerprint);

      if (existingBlock) {
        logSecurityEvent(store, {
          kind: 'user-login-blocked',
          level: 'warning',
          scope: 'user',
          attemptedCode: code || '(leer)',
          message: 'Gesperrter Nutzer-Login erneut versucht'
        });
        await writeStore(store);
        sendJson(res, 429, {
          error: 'Zu viele Login-Versuche. Bitte spaeter erneut versuchen.',
          retryAfterMinutes: Math.max(1, Math.ceil((cooldownExpiresAt(existingBlock) - Date.now()) / 60000)),
          remainingAttempts: 0,
          maxAttempts: MAX_LOGIN_FAILURES,
          adminNotified: true
        });
        return;
      }

      const user = store.users.find((entry) => entry.code === code && verifyPin(pin, entry.pin));

      if (!user) {
        const result = registerLoginFailure(store, 'user-login', fingerprint);
        logSecurityEvent(store, {
          kind: result.blocked ? 'user-login-block' : 'user-login-failure',
          level: result.blocked ? 'critical' : 'warning',
          scope: 'user',
          attemptedCode: code || '(leer)',
          remainingAttempts: result.remainingAttempts,
          message: result.blocked ? 'Nutzer-Login nach Fehlversuchen gesperrt' : 'Falsche Nutzer-Zugangsdaten eingegeben'
        });
        await writeStore(store);
        sendJson(res, result.blocked ? 429 : 401, {
          error: result.blocked ? 'Zu viele Login-Versuche. Bitte spaeter erneut versuchen.' : 'Login-Code oder PIN ist falsch.',
          remainingAttempts: result.remainingAttempts,
          maxAttempts: MAX_LOGIN_FAILURES,
          retryAfterMinutes: result.blocked ? Math.max(1, Math.ceil(result.blockMs / 60000)) : undefined,
          adminNotified: true
        });
        return;
      }

      if (res.__securityApi && user.role !== 'company') {
        logSecurityEvent(store, {
          kind: 'security-app-role-rejected',
          level: 'warning',
          scope: 'security-app',
          attemptedCode: code || '(leer)',
          message: 'Privatkonto am Firmenzugang abgewiesen'
        });
        await writeStore(store);
        sendJson(res, 403, { error: 'Dieser Zugang ist ausschließlich für freigeschaltete Sicherheitsdienste.' });
        return;
      }

      clearCooldowns(store, ['user-login-failure', 'user-login-block'], fingerprint);
      const token = createToken();
      store.sessions.push({
        token,
        userId: user.id,
        createdAt: new Date().toISOString()
      });

      if (user.role === 'company' && isFiniteLatLng(lat, lng)) {
        updateUserLocation(store, user.id, lat, lng);
      }

      await writeStore(store);
      sendJson(res, 200, {
        token,
        user: {
          id: user.id,
          name: user.name,
          role: user.role,
          companyId: user.companyId,
          companyName: user.companyName
        }
      });
    } catch {
      logSecurityEvent(store, {
        kind: 'user-login-error',
        level: 'warning',
        scope: 'user',
        message: 'Fehlerhafte Nutzer-Login-Anfrage'
      });
      await writeStore(store);
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/auth/register' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const name = String(parsed.name || '').trim();
      const code = normalizeLoginCode(parsed.code);
      const pin = String(parsed.pin || '').trim();
      const email = normalizeEmail(parsed.email);
      const newsletterOptIn = parsed.newsletterOptIn === true;
      const fingerprint = requestFingerprint(req, 'private-register', `${code}|${email}`);
      const existingBlock = activeCooldownEntry(store, 'private-register-block', fingerprint);

      if (existingBlock) {
        logSecurityEvent(store, {
          kind: 'private-register-blocked',
          level: 'warning',
          scope: 'registration',
          attemptedCode: code || '(leer)',
          message: 'Gesperrte Privat-Registrierung erneut versucht'
        });
        await writeStore(store);
        sendJson(res, 429, {
          error: 'Zu viele Registrierungsversuche. Bitte spaeter erneut versuchen.',
          retryAfterMinutes: Math.max(1, Math.ceil((cooldownExpiresAt(existingBlock) - Date.now()) / 60000))
        });
        return;
      }

      const activeSuccessCooldown = activeCooldownEntry(store, 'private-register-success', fingerprint);
      if (activeSuccessCooldown) {
        sendJson(res, 429, {
          error: 'Bitte warte kurz, bevor du ein weiteres Privatkonto auf diesem Geraet anlegst.',
          retryAfterMinutes: Math.max(1, Math.ceil((cooldownExpiresAt(activeSuccessCooldown) - Date.now()) / 60000))
        });
        return;
      }

      if (!name || !isValidLoginCode(code) || !isValidManagedPin(pin)) {
        const result = registerLoginFailure(store, 'private-register', fingerprint);
        logSecurityEvent(store, {
          kind: result.blocked ? 'private-register-block' : 'private-register-invalid',
          level: result.blocked ? 'critical' : 'warning',
          scope: 'registration',
          attemptedCode: code || '(leer)',
          remainingAttempts: result.remainingAttempts,
          message: result.blocked ? 'Privat-Registrierung nach Fehlversuchen gesperrt' : 'Privat-Registrierung mit unvollstaendigen Daten'
        });
        await writeStore(store);
        sendJson(res, result.blocked ? 429 : 400, {
          error: 'Bitte Name, gueltigen Login-Code und PIN im Format 00000aa angeben.',
          remainingAttempts: result.remainingAttempts,
          maxAttempts: MAX_LOGIN_FAILURES,
          retryAfterMinutes: result.blocked ? Math.max(1, Math.ceil(result.blockMs / 60000)) : undefined
        });
        return;
      }

      if (email && !isValidEmail(email)) {
        const result = registerLoginFailure(store, 'private-register', fingerprint);
        logSecurityEvent(store, {
          kind: result.blocked ? 'private-register-block' : 'private-register-email-invalid',
          level: result.blocked ? 'critical' : 'warning',
          scope: 'registration',
          attemptedCode: code || '(leer)',
          remainingAttempts: result.remainingAttempts,
          message: result.blocked ? 'Privat-Registrierung nach falscher E-Mail-Eingabe gesperrt' : 'Privat-Registrierung mit ungueltiger E-Mail'
        });
        await writeStore(store);
        sendJson(res, result.blocked ? 429 : 400, {
          error: 'Bitte eine gueltige E-Mail-Adresse angeben.',
          remainingAttempts: result.remainingAttempts,
          maxAttempts: MAX_LOGIN_FAILURES,
          retryAfterMinutes: result.blocked ? Math.max(1, Math.ceil(result.blockMs / 60000)) : undefined
        });
        return;
      }

      if (newsletterOptIn && !email) {
        sendJson(res, 400, { error: 'Fuer Neuigkeiten per E-Mail wird eine E-Mail-Adresse benoetigt.' });
        return;
      }

      if (store.users.some((user) => user.code === code)) {
        sendJson(res, 409, { error: 'Dieser Login-Code ist bereits vergeben.' });
        return;
      }

      if (email && store.users.some((user) => normalizeEmail(user.email) === email)) {
        sendJson(res, 409, { error: 'Diese E-Mail-Adresse ist bereits registriert.' });
        return;
      }

      clearCooldowns(store, ['private-register-failure', 'private-register-block'], fingerprint);
      const newsletterFields = applyNewsletterSelection({
        email,
        role: 'private',
        requestedOptIn: newsletterOptIn,
        source: 'self-service'
      });

      const user = {
        id: `u-private-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        code,
        pin: hashPin(pin),
        role: 'private',
        name,
        email: newsletterFields.email,
        newsletterOptIn: newsletterFields.newsletterOptIn,
        newsletterOptInAt: newsletterFields.newsletterOptInAt,
        newsletterStatus: newsletterFields.newsletterStatus,
        newsletterRequestedAt: newsletterFields.newsletterRequestedAt,
        newsletterConfirmedAt: newsletterFields.newsletterConfirmedAt,
        newsletterTokenHash: newsletterFields.newsletterTokenHash,
        newsletterDeliveryState: newsletterFields.newsletterDeliveryState,
        createdAt: new Date().toISOString(),
        registrationSource: 'self-service',
        companyId: null,
        companyName: null,
        lastKnownLocation: null
      };

      const token = createToken();
      store.users.push(user);
      store.sessions.push({
        token,
        userId: user.id,
        createdAt: new Date().toISOString()
      });
      pushCooldown(store, 'private-register-success', fingerprint, REGISTRATION_SUCCESS_COOLDOWN_MS);
      logSecurityEvent(store, {
        kind: 'private-register-success',
        level: 'info',
        scope: 'registration',
        attemptedCode: code,
        message: newsletterOptIn ? 'Neuer Privatnutzer mit vorbereiteter Newsletter-Einwilligung registriert' : 'Neuer Privatnutzer registriert'
      });

      await writeStore(store);
      sendJson(res, 201, {
        token,
        user: {
          id: user.id,
          name: user.name,
          role: user.role,
          companyId: null,
          companyName: null
        },
        registration: {
          email: user.email,
          newsletterOptIn: user.newsletterOptIn,
          newsletterStatus: user.newsletterStatus,
          newsletterDeliveryState: user.newsletterDeliveryState,
          confirmationPrepared: Boolean(user.newsletterTokenHash)
        }
      });
    } catch {
      logSecurityEvent(store, {
        kind: 'private-register-error',
        level: 'warning',
        scope: 'registration',
        message: 'Fehlerhafte Registrierungsanfrage'
      });
      await writeStore(store);
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/newsletter/confirm' && req.method === 'GET') {
    const token = String(url.searchParams.get('token') || '').trim();
    if (!token) {
      sendJson(res, 400, { error: 'Bestaetigungslink unvollstaendig.' });
      return;
    }

    const tokenHash = hashNewsletterToken(token);
    const user = store.users.find((entry) => entry.newsletterTokenHash === tokenHash && entry.newsletterStatus === 'pending');
    if (!user) {
      sendJson(res, 404, { error: 'Dieser Bestaetigungslink ist ungueltig oder wurde bereits verwendet.' });
      return;
    }

    const now = new Date().toISOString();
    store.users = store.users.map((entry) =>
      entry.id !== user.id
        ? entry
        : {
            ...entry,
            newsletterOptIn: true,
            newsletterOptInAt: now,
            newsletterStatus: 'confirmed',
            newsletterConfirmedAt: now,
            newsletterTokenHash: null,
            newsletterDeliveryState: newsletterSenderConfigured() ? 'confirmed' : 'confirmed_without_sender'
          }
    );
    logSecurityEvent(store, {
      kind: 'newsletter-confirmed',
      level: 'info',
      scope: 'registration',
      attemptedCode: user.code,
      message: 'Newsletter-Einwilligung bestaetigt'
    });
    await writeStore(store);
    sendJson(res, 200, {
      ok: true,
      message: 'Newsletter-Anmeldung bestaetigt.',
      email: user.email
    });
    return;
  }

  if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const token = String(parsed.token || getBearerToken(req));
      store.sessions = store.sessions.filter((entry) => entry.token !== token);
      await writeStore(store);
      sendJson(res, 200, { ok: true });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/me' && req.method === 'GET') {
    const token = requestToken(req, url);
    const auth = findUserByToken(store, token);
    if (!auth) {
      sendJson(res, 401, { error: 'Nicht angemeldet' });
      return;
    }

    const { user } = auth;
    if (res.__securityApi && user.role !== 'company') {
      sendJson(res, 403, { error: 'Nur für freigeschaltete Sicherheitsdienste' });
      return;
    }
    const activeSessionUserIds = new Set(store.sessions.map((entry) => entry.userId));
    const companyMembers = user.companyId
      ? store.users
          .filter((entry) => entry.companyId === user.companyId && entry.lastKnownLocation && activeSessionUserIds.has(entry.id))
          .map((entry) => ({
            id: entry.id,
            name: entry.name,
            location: entry.lastKnownLocation,
            companyName: entry.companyName,
            companyColor: store.companies.find((company) => company.id === entry.companyId)?.color || '#2563eb'
          }))
      : [];

    await writeStore(store);
    sendJson(res, 200, {
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        companyId: user.companyId,
        companyName: user.companyName
      },
      companyMembers
    });
    return;
  }

  if (url.pathname === '/api/location' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const token = String(parsed.token || '');
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      const share = parsed.share !== false;
      const auth = findUserByToken(store, token);

      if (!auth) {
        sendJson(res, 401, { error: 'Nicht angemeldet' });
        return;
      }
      if (auth.user.role !== 'company') {
        clearUserLocation(store, auth.user.id);
        await writeStore(store);
        sendJson(res, 200, { ok: true, sharing: false });
        return;
      }
      if (!share) {
        clearUserLocation(store, auth.user.id);
        await writeStore(store);
        sendJson(res, 200, { ok: true, sharing: false });
        return;
      }
      if (!isFiniteLatLng(lat, lng)) {
        sendJson(res, 400, { error: 'Ungultige Koordinaten' });
        return;
      }

      updateUserLocation(store, auth.user.id, lat, lng);
      await writeStore(store);
      sendJson(res, 200, { ok: true, sharing: true });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/alert' && req.method === 'POST') {
    try {
      const parsed = JSON.parse((await readBody(req)) || '{}');
      const token = String(parsed.token || '');
      const lat = Number(parsed.lat);
      const lng = Number(parsed.lng);
      const alertType = String(parsed.alertType || 'general');
      const note = String(parsed.note || '').slice(0, 220);
      const auth = findUserByToken(store, token);

      if (!auth) {
        sendJson(res, 401, { error: 'Nicht angemeldet' });
        return;
      }
      if (auth.user.role !== 'company') {
        sendJson(res, 403, { error: 'Warnmeldungen sind ausschließlich für freigeschaltete Sicherheitsdienste verfügbar.' });
        return;
      }
      if (!isFiniteLatLng(lat, lng)) {
        sendJson(res, 400, { error: 'Ungultige Koordinaten' });
        return;
      }
      if (auth.user.role === 'company' && alertType !== 'general' && !COMPANY_ALERT_TYPES.includes(alertType)) {
        sendJson(res, 400, { error: 'Unbekannter Alarmtyp' });
        return;
      }

      if (auth.user.role === 'company') {
        updateUserLocation(store, auth.user.id, lat, lng);
      }
      const snapped = snapToGrid(lat, lng);
      const company = auth.user.companyId
        ? store.companies.find((entry) => entry.id === auth.user.companyId) || null
        : null;

      const alertId = `alert-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const createdAt = new Date().toISOString();
      const anonymized = {
        id: alertId,
        lat: snapped.lat,
        lng: snapped.lng,
        score: 6,
        alertType,
        note: '',
        createdAt,
        source: 'registered_alert_anonymized'
      };
      const audit = buildAlertAudit({
        alertId,
        createdAt,
        lat: snapped.lat,
        lng: snapped.lng,
        alertType,
        note,
        user: auth.user,
        company
      });

      store.alerts.push(anonymized);
      store.alertAudits = store.alertAudits || [];
      store.alertAudits.push(audit);

      await writeStore(store);
      sendJson(res, 201, { ok: true });
    } catch (error) {
      if (error instanceof StorageError) throw error;
      sendJson(res, 400, { error: 'JSON konnte nicht gelesen werden' });
    }
    return;
  }

  if (url.pathname === '/api/company-feed' && req.method === 'GET') {
    const token = requestToken(req, url);
    const auth = findUserByToken(store, token);
    if (!auth) {
      sendJson(res, 401, { error: 'Nicht angemeldet' });
      return;
    }
    if (auth.user.role !== 'company') {
      sendJson(res, 403, { error: 'Nur fur Firmenkonten' });
      return;
    }

    const activeSessionUserIds = new Set(store.sessions.map((entry) => entry.userId));
    const members = store.users
      .filter((entry) => entry.companyId === auth.user.companyId && entry.lastKnownLocation && activeSessionUserIds.has(entry.id))
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        location: entry.lastKnownLocation
      }));

    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const alerts = (store.alertAudits || [])
      .filter((entry) => (
        entry.reporter?.role === 'company' &&
        entry.reporter?.companyId === auth.user.companyId &&
        new Date(entry.createdAt).getTime() >= cutoff
      ))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    await writeStore(store);
    sendJson(res, 200, { members, alerts });
    return;
  }

  serveStatic(req, res);
}

let apiRequestQueue = Promise.resolve();
const server = http.createServer((req, res) => {
  const pathname = String(req.url || '/').split('?')[0];
  const run = () => handleRequest(req, res);
  const task = pathname.startsWith('/api/') && pathname !== '/api/public/weather'
    ? (apiRequestQueue = apiRequestQueue.then(run, run))
    : run();
  Promise.resolve(task).catch((error) => {
    console.error('Request fehlgeschlagen:', error.code || error.name);
    if (!res.headersSent) sendJson(res, error instanceof StorageError ? error.status : 500, {
      error: error instanceof StorageError ? error.message : 'Interner Serverfehler',
      ...(error instanceof StorageError ? { code: error.code } : {})
    });
    else if (!res.writableEnded) res.end();
  });
});

server.listen(PORT, process.env.HOST || undefined, () => {
  console.log(`sicherodernicht lauft auf http://localhost:${server.address().port}`);
  console.log(`Speicher: ${STORAGE_CONFIG.mode}${STORAGE_CONFIG.mode === 'managed-simulated' ? ' · lokale Simulation · keine Cloud-Verbindung' : ''}`);
});

process.once('SIGTERM', () => {
  server.close(async () => { await repository.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 10000).unref();
});
