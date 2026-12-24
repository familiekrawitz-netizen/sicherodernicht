'use strict';

const { StorageError } = require('./storage');

function openPostgres(connectionString) {
  // Keine URL-Option darf die Zertifikatsprüfung des Treibers abschalten.
  let url;
  try { url = new URL(connectionString); } catch { /* keine Zugangsdaten protokollieren */ }
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
      !url.username || !url.password || url.pathname.length < 2) {
    throw new Error('Ungültige PostgreSQL-Verbindung.');
  }
  const { Pool } = require('pg');
  const pool = new Pool({
    host: url.hostname, port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    ssl: { rejectUnauthorized: true }, max: 3, idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 5000, query_timeout: 8000
  });
  pool.on('error', () => console.error('PostgreSQL: inaktive Verbindung unterbrochen.'));
  return new PostgresRepository(pool);
}

// Für die kleine Testgruppe: atomarer Snapshot, keine lokalen Kopien.
class PostgresRepository {
  constructor(pool) { this.pool = pool; }

  async query(sql, params = []) {
    try {
      const { rows } = await this.pool.query(sql, params);
      return rows[0];
    } catch {
      throw new StorageError('storage_unavailable', 'Speicher vorübergehend nicht erreichbar. Bitte später erneut versuchen.');
    }
  }

  async read() {
    const row = await this.query('SELECT payload, revision FROM sicherodernicht_test.app_store WHERE id=1');
    if (!row) throw new StorageError('storage_missing', 'Testdatenbestand fehlt.');
    return row;
  }

  async write(payload, expectedRevision) {
    const result = await this.query(
      'UPDATE sicherodernicht_test.app_store SET payload=$1::json, updated_at=now(), revision=revision+1 WHERE id=1 AND revision=$2 RETURNING revision',
      [JSON.stringify(payload), expectedRevision]);
    if (!result) throw new StorageError('storage_conflict', 'Daten wurden inzwischen geändert. Bitte erneut versuchen.', 409);
    return result.revision;
  }

  async health() {
    const row = await this.query("SELECT has_table_privilege('sicherodernicht_test.app_store','UPDATE') AND NOT pg_is_in_recovery() AS writable FROM sicherodernicht_test.app_store WHERE id=1");
    if (!row?.writable) throw new StorageError('storage_not_ready', 'Speicher nicht bereit.');
    return true;
  }

  async describe() {
    const row = await this.query('SELECT octet_length(payload::text) AS bytes, revision FROM sicherodernicht_test.app_store WHERE id=1');
    if (!row) throw new StorageError('storage_missing', 'Testdatenbestand fehlt.');
    return { mode: 'postgres', simulated: false, storedBytes: row.bytes, revision: row.revision, quotaBytes: null };
  }

  close() { return this.pool.end(); }
}

module.exports = { openPostgres, PostgresRepository };
