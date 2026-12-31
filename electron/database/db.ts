import initSqlJs, { Database } from 'sql.js';
import path from 'node:path';
import fs from 'node:fs';
import { app } from 'electron';
import crypto from 'node:crypto';

export interface ProfileRecord {
  id: string;
  name: string;
  mode: 'simple' | 'advanced';
  is_active: number;
  created_at: string;
}

export interface DeviceRecord {
  id: string;
  profile_id: string;
  name: string;
  type: 'tv' | 'audio' | 'lighting' | 'pc' | 'printer3d' | 'domotics' | 'console';
  protocol: string;
  endpoint: string;
  status: 'online' | 'offline' | 'unconfigured';
  state_json: string;
  created_at: string;
}

export interface AutomationRecord {
  id: string;
  profile_id: string;
  name: string;
  triggers_json: string;
  actions_json: string;
  enabled: number;
  created_at: string;
}

export interface AuditLogRecord {
  id: number;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'SECURITY';
  module: string;
  message: string;
}

export class TzzDatabase {
  private db!: Database;
  private dbPath: string;

  constructor() {
    const userDataPath = app.getPath('userData');
    this.dbPath = path.join(userDataPath, 'tzz_core.db');
  }

  public async init(): Promise<void> {
    const wasmPath = path.join(app.getAppPath(), 'node_modules/sql.js/dist/sql-wasm.wasm');
    const SQL = await initSqlJs({
      locateFile: () => wasmPath
    });

    if (fs.existsSync(this.dbPath)) {
      const fileBuffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      this.db = new SQL.Database();
    }

    this.db.run('PRAGMA foreign_keys = ON;');
    this.initializeSchema();
    this.persist();
  }

  private persist(): void {
    const data = this.db.export();
    fs.writeFileSync(this.dbPath, Buffer.from(data));
  }

  private queryAll<T>(sql: string, params: (string | number)[] = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    stmt.free();
    return rows;
  }

  private queryOne<T>(sql: string, params: (string | number)[] = []): T | undefined {
    const rows = this.queryAll<T>(sql, params);
    return rows[0];
  }

  private run(sql: string, params: (string | number)[] = []): void {
    this.db.run(sql, params);
    this.persist();
  }

  private initializeSchema(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        mode TEXT NOT NULL CHECK(mode IN ('simple', 'advanced')),
        is_active INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        protocol TEXT NOT NULL,
        endpoint TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'unconfigured',
        state_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS automations (
        id TEXT PRIMARY KEY,
        profile_id TEXT NOT NULL,
        name TEXT NOT NULL,
        triggers_json TEXT NOT NULL DEFAULT '[]',
        actions_json TEXT NOT NULL DEFAULT '[]',
        enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT NOT NULL,
        level TEXT NOT NULL,
        module TEXT NOT NULL,
        message TEXT NOT NULL
      );
    `);

    const count = this.queryOne<{ total: number }>('SELECT COUNT(*) as total FROM profiles');
    if (!count || count.total === 0) {
      const defaultId = crypto.randomUUID();
      const now = new Date().toISOString();
      this.db.run('INSERT INTO profiles (id, name, mode, is_active, created_at) VALUES (?, ?, ?, 1, ?)', [
        defaultId,
        'Principal',
        'advanced',
        now
      ]);

      this.db.run(
        'INSERT INTO devices (id, profile_id, name, type, protocol, endpoint, status, state_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          crypto.randomUUID(),
          defaultId,
          'Estação Windows 11 (Local)',
          'pc',
          'win32-local',
          '127.0.0.1',
          'online',
          JSON.stringify({ power: 'on', volume: 50 }),
          now
        ]
      );

      this.log('INFO', 'DATABASE', 'Base de dados SQLite (WASM) inicializada e perfil Principal criado.');
    }
  }

  public log(level: 'INFO' | 'WARN' | 'SECURITY', module: string, message: string): void {
    this.run('INSERT INTO audit_logs (timestamp, level, module, message) VALUES (?, ?, ?, ?)', [
      new Date().toISOString(),
      level,
      module,
      message
    ]);
  }

  public getProfiles(): ProfileRecord[] {
    return this.queryAll<ProfileRecord>('SELECT * FROM profiles ORDER BY created_at ASC');
  }

  public getActiveProfile(): ProfileRecord {
    const active = this.queryOne<ProfileRecord>('SELECT * FROM profiles WHERE is_active = 1 LIMIT 1');
    if (active) return active;
    const fallback = this.queryOne<ProfileRecord>('SELECT * FROM profiles LIMIT 1')!;
    this.setActiveProfile(fallback.id);
    return fallback;
  }

  public createProfile(name: string, mode: 'simple' | 'advanced'): ProfileRecord {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.run('INSERT INTO profiles (id, name, mode, is_active, created_at) VALUES (?, ?, ?, 0, ?)', [
      id,
      name,
      mode,
      now
    ]);
    this.log('INFO', 'PROFILES', `Perfil criado: "${name}" (${mode}).`);
    return this.queryOne<ProfileRecord>('SELECT * FROM profiles WHERE id = ?', [id])!;
  }

  public setActiveProfile(id: string): void {
    this.db.run('UPDATE profiles SET is_active = 0');
    this.db.run('UPDATE profiles SET is_active = 1 WHERE id = ?', [id]);
    this.persist();
    this.log('INFO', 'PROFILES', `Perfil ativo alterado para ID ${id}.`);
  }

  public deleteProfile(id: string): boolean {
    const all = this.getProfiles();
    if (all.length <= 1) return false;
    const target = all.find((p) => p.id === id);
    if (!target) return false;

    this.run('DELETE FROM profiles WHERE id = ?', [id]);
    if (target.is_active === 1) {
      const remaining = this.getProfiles()[0];
      if (remaining) this.setActiveProfile(remaining.id);
    }
    this.log('WARN', 'PROFILES', `Perfil eliminado: "${target.name}".`);
    return true;
  }

  public getDevices(profileId: string): DeviceRecord[] {
    return this.queryAll<DeviceRecord>('SELECT * FROM devices WHERE profile_id = ? ORDER BY created_at ASC', [
      profileId
    ]);
  }

  public addDevice(input: {
    profileId: string;
    name: string;
    type: DeviceRecord['type'];
    protocol: string;
    endpoint: string;
  }): DeviceRecord {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.run(
      'INSERT INTO devices (id, profile_id, name, type, protocol, endpoint, status, state_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, input.profileId, input.name, input.type, input.protocol, input.endpoint, 'unconfigured', '{}', now]
    );

    this.log('INFO', 'DEVICES', `Dispositivo registado: "${input.name}" [${input.protocol}].`);
    return this.queryOne<DeviceRecord>('SELECT * FROM devices WHERE id = ?', [id])!;
  }

  public renameDevice(id: string, newName: string): void {
    this.run('UPDATE devices SET name = ? WHERE id = ?', [newName, id]);
    this.log('INFO', 'DEVICES', `Dispositivo renomeado para "${newName}" (ID: ${id}).`);
  }

  public removeDevice(id: string): void {
    this.run('DELETE FROM devices WHERE id = ?', [id]);
    this.log('WARN', 'DEVICES', `Dispositivo removido (ID: ${id}).`);
  }

  public getAutomations(profileId: string): AutomationRecord[] {
    return this.queryAll<AutomationRecord>(
      'SELECT * FROM automations WHERE profile_id = ? ORDER BY created_at DESC',
      [profileId]
    );
  }

  public saveAutomation(input: {
    profileId: string;
    name: string;
    triggers: string[];
    actions: Array<{ deviceId: string; command: string }>;
  }): AutomationRecord {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.run(
      'INSERT INTO automations (id, profile_id, name, triggers_json, actions_json, enabled, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)',
      [id, input.profileId, input.name, JSON.stringify(input.triggers), JSON.stringify(input.actions), now]
    );

    this.log('INFO', 'AUTOMATIONS', `Rotina criada: "${input.name}" com ${input.actions.length} ação(ões).`);
    return this.queryOne<AutomationRecord>('SELECT * FROM automations WHERE id = ?', [id])!;
  }

  public toggleAutomation(id: string, enabled: boolean): void {
    this.run('UPDATE automations SET enabled = ? WHERE id = ?', [enabled ? 1 : 0, id]);
  }

  public deleteAutomation(id: string): void {
    this.run('DELETE FROM automations WHERE id = ?', [id]);
    this.log('WARN', 'AUTOMATIONS', `Rotina eliminada (ID: ${id}).`);
  }

  public getSetting(key: string): string | undefined {
    const row = this.queryOne<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key]);
    return row?.value;
  }

  public setSetting(key: string, value: string): void {
    this.run('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
  }

  public deleteSetting(key: string): void {
    this.run('DELETE FROM app_settings WHERE key = ?', [key]);
  }

  public getAuditLogs(limit = 50): AuditLogRecord[] {
    return this.queryAll<AuditLogRecord>('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?', [limit]);
  }
}