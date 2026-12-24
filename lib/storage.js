const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

class StorageError extends Error {
  constructor(code, message, status = 503) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function numberSetting(env, key, fallback, min, max) {
  const value = Number(env[key] ?? fallback);
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(`Ungültige Einstellung: ${key}`);
  return value;
}

function storageConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const mode = env.STORAGE_MODE || (production ? 'sqlite' : 'managed-simulated');
  if (mode === 'postgres') {
    if (!env.DATABASE_URL?.trim()) throw new Error('PostgreSQL benötigt DATABASE_URL.');
    if (!env.ANTI_ABUSE_SECRET?.trim()) throw new Error('PostgreSQL benötigt einen stabilen ANTI_ABUSE_SECRET.');
    return { mode };
  }
  if (!['sqlite', 'managed-simulated'].includes(mode)) {
    throw new Error('STORAGE_MODE muss sqlite, postgres oder managed-simulated sein.');
  }
  if (production && mode === 'managed-simulated') throw new Error('Speichersimulation darf nicht in Produktion laufen.');
  const plan = env.STORAGE_SIM_PLAN || 'supabase-pro';
  const limits = { 'supabase-pro': 8_000_000_000, 'supabase-free': 500_000_000, 'neon-free': 500_000_000 };
  if (!limits[plan]) throw new Error('Unbekanntes STORAGE_SIM_PLAN');
  const fault = env.STORAGE_SIM_FAULT || 'none';
  if (!['none', 'unavailable', 'read-only'].includes(fault)) throw new Error('Unbekannter Speicher-Ausfallmodus');
  return {
    mode, plan,
    quotaBytes: numberSetting(env, 'STORAGE_SIM_QUOTA_BYTES', limits[plan], 1, 1e12),
    latencyMs: numberSetting(env, 'STORAGE_SIM_LATENCY_MS', 15, 0, 5000),
    fault
  };
}

// Gemeinsamer Vertrag für SQLite und PostgreSQL:
// read() -> { payload, revision }, write(payload, expectedRevision) -> revision,
// health(), describe(), close(). Niemals bei Cloud-Ausfall eine zweite Datenquelle öffnen.
class SnapshotRepository {
  constructor(filename, seed, config = storageConfig()) {
    if (config.mode === 'postgres') throw new Error('Kein lokaler Ersatz für PostgreSQL.');
    this.config = config;
    this.filename = filename;
    fs.mkdirSync(path.dirname(filename), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(filename);
    fs.chmodSync(filename, 0o600);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;');
    this.db.exec('CREATE TABLE IF NOT EXISTS app_store (id INTEGER PRIMARY KEY CHECK (id=1), payload TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0) STRICT;');
    if (!this.db.prepare('PRAGMA table_info(app_store)').all().some(column => column.name === 'revision')) {
      this.db.exec('ALTER TABLE app_store ADD COLUMN revision INTEGER NOT NULL DEFAULT 0');
    }
    if (!this.db.prepare('SELECT id FROM app_store WHERE id=1').get()) {
      this.db.prepare('INSERT INTO app_store (id,payload,updated_at,revision) VALUES (1,?,?,0)')
        .run(JSON.stringify(typeof seed === 'function' ? seed() : seed), new Date().toISOString());
    }
  }

  async simulate(write = false) {
    if (this.config.mode !== 'managed-simulated') return;
    if (this.config.latencyMs) await new Promise(resolve => setTimeout(resolve, this.config.latencyMs));
    if (this.config.fault === 'unavailable' || (write && this.config.fault === 'read-only')) {
      throw new StorageError('storage_unavailable', 'Speichern ist vorübergehend nicht möglich. Bitte später erneut versuchen.');
    }
  }

  async read() {
    await this.simulate();
    const row = this.db.prepare('SELECT payload, revision FROM app_store WHERE id=1').get();
    if (!row) throw new StorageError('storage_missing', 'Datenbestand fehlt.');
    return { payload: JSON.parse(row.payload), revision: row.revision };
  }

  async write(payload, expectedRevision) {
    const json = JSON.stringify(payload);
    await this.simulate(true);
    if (this.config.mode === 'managed-simulated' && Buffer.byteLength(json) > this.config.quotaBytes) {
      throw new StorageError('storage_quota', 'Speicher derzeit ausgelastet. Bitte später erneut versuchen.');
    }
    const result = this.db.prepare('UPDATE app_store SET payload=?, updated_at=?, revision=revision+1 WHERE id=1 AND revision=?')
      .run(json, new Date().toISOString(), expectedRevision);
    if (result.changes !== 1) throw new StorageError('storage_conflict', 'Daten wurden inzwischen geändert. Bitte erneut versuchen.', 409);
    return expectedRevision + 1;
  }

  async health() {
    await this.simulate(true);
    const row = this.db.prepare('SELECT length(CAST(payload AS BLOB)) AS bytes FROM app_store WHERE id=1').get();
    if (!row || (this.config.mode === 'managed-simulated' && row.bytes >= this.config.quotaBytes)) {
      throw new StorageError('storage_not_ready', 'Speicher nicht bereit.');
    }
    return true;
  }

  describe() {
    const row = this.db.prepare('SELECT length(CAST(payload AS BLOB)) AS bytes, revision FROM app_store WHERE id=1').get();
    return {
      mode: this.config.mode,
      simulated: this.config.mode === 'managed-simulated',
      simulatedPlan: this.config.mode === 'managed-simulated' ? this.config.plan : null,
      storedBytes: row.bytes,
      revision: row.revision,
      // JSON-Nutzlast; kein exakter PostgreSQL-Verbrauch inkl. Index/WAL.
      quotaBytes: this.config.mode === 'managed-simulated' ? this.config.quotaBytes : null,
      externalRequests: 0
    };
  }

  close() { this.db.close(); }
}

module.exports = { SnapshotRepository, StorageError, storageConfig };
