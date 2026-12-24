const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

function backupKey(dataDir, env = process.env) {
  if (env.BACKUP_KEY) {
    if (!/^[a-f0-9]{64}$/i.test(env.BACKUP_KEY)) throw new Error('BACKUP_KEY muss 64 Hex-Zeichen enthalten.');
    return Buffer.from(env.BACKUP_KEY, 'hex');
  }
  const file = path.join(dataDir, '.backup-key');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32), { mode: 0o600, flag: 'wx' });
  const key = fs.readFileSync(file);
  if (key.length !== 32) throw new Error('Ungültiger Backup-Schlüssel.');
  return key;
}

function createBackup(dataDir, { daily = false } = {}) {
  const filename = path.join(dataDir, 'store.sqlite');
  if (!fs.existsSync(filename)) return null;
  const backupDir = path.join(dataDir, 'backups');
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const stamp = daily ? new Date().toISOString().slice(0, 10) : `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const target = path.join(backupDir, `snapshot-${stamp}.enc`);
  if (daily && fs.existsSync(target)) return target;
  const db = new DatabaseSync(filename, { readOnly: true });
  let payload;
  try {
    payload = JSON.parse(db.prepare('SELECT payload FROM app_store WHERE id=1').get().payload);
  } finally { db.close(); }
  const secretFile = path.join(dataDir, '.anti-abuse-secret');
  const archive = { format: 'sicherodernicht-backup-v1', createdAt: new Date().toISOString(), payload,
    antiAbuseSecret: fs.existsSync(secretFile) ? fs.readFileSync(secretFile, 'utf8').trim() : null };
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', backupKey(dataDir), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(archive), 'utf8'), cipher.final()]);
  const envelope = Buffer.concat([Buffer.from('SON1'), iv, cipher.getAuthTag(), encrypted]);
  const temp = `${target}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(temp, envelope, { mode: 0o600, flag: 'wx', flush: true });
  fs.renameSync(temp, target);
  return target;
}

function decryptBackup(filename, key) {
  const bytes = fs.readFileSync(filename);
  if (bytes.subarray(0, 4).toString() !== 'SON1') throw new Error('Unbekanntes Backupformat.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, bytes.subarray(4, 16));
  decipher.setAuthTag(bytes.subarray(16, 32));
  const archive = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(32)), decipher.final()]).toString('utf8'));
  if (archive.format !== 'sicherodernicht-backup-v1' || !archive.payload || typeof archive.payload !== 'object') throw new Error('Ungültiger Datenbestand.');
  return archive;
}

function restoreBackup(filename, key, destination) {
  const archive = decryptBackup(filename, key);
  // Nie einen vorhandenen Bestand überschreiben, auch nicht bei unvollständigem Restore.
  fs.mkdirSync(destination, { mode: 0o700 });
  fs.writeFileSync(path.join(destination, 'store.json'), JSON.stringify(archive.payload), { mode: 0o600, flag: 'wx' });
  if (archive.antiAbuseSecret) fs.writeFileSync(path.join(destination, '.anti-abuse-secret'), archive.antiAbuseSecret, { mode: 0o600, flag: 'wx' });
  return { createdAt: archive.createdAt, destination };
}

module.exports = { createBackup, backupKey, decryptBackup, restoreBackup };
