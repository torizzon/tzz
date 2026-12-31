import { app, BrowserWindow, ipcMain, safeStorage } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import { z } from 'zod';
import { TzzDatabase } from './database/db';
import { CastService } from './integrations/castService';
import { SpotifyService } from './integrations/spotifyService';
import { VidaaService } from './integrations/vidaaService';
import { WindowsService, Win32Action } from './integrations/windowsService';

let mainWindow: BrowserWindow | null = null;
let db: TzzDatabase;
let castService: CastService;
let spotifyService: SpotifyService;
let vidaaService: VidaaService;
let windowsService: WindowsService;

const ProfileCreateSchema = z.object({
  name: z.string().trim().min(1).max(40),
  mode: z.enum(['simple', 'advanced'])
});

const DeviceAddSchema = z.object({
  profileId: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  type: z.enum(['tv', 'audio', 'lighting', 'pc', 'printer3d', 'domotics', 'console']),
  protocol: z.string().trim().min(1).max(40),
  endpoint: z.string().trim().min(1).max(120)
});

const AutomationSaveSchema = z.object({
  profileId: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  triggers: z.array(z.string().trim().min(1)).min(1),
  actions: z
    .array(
      z.object({
        deviceId: z.string().min(1),
        command: z.string().min(1)
      })
    )
    .min(1)
});

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: '#050505',
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // A janela nunca sai da aplicação nem abre outras.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e) => e.preventDefault());

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (mainWindow?.isMaximized()) mainWindow.unmaximize();
    else mainWindow?.maximize();
  });
  ipcMain.handle('window:close', () => mainWindow?.close());

  ipcMain.handle('boot:run', async (event) => {
    const sendStep = (step: string, progress: number, ready = false) => {
      event.sender.send('boot:progress', { step, progress, ready });
    };

    sendStep('A verificar cofre de credenciais Windows DPAPI...', 25);
    const encryptionAvailable = safeStorage.isEncryptionAvailable();

    sendStep('A montar esquema relacional SQLite...', 55);
    const activeProfile = db.getActiveProfile();

    sendStep(`A carregar dispositivos do perfil "${activeProfile.name}"...`, 80);
    const devices = db.getDevices(activeProfile.id);

    sendStep(
      `Núcleo operacional (${devices.length} nó(s) | Spotify: ${spotifyService.isConnected() ? 'Ligado' : 'Desligado'})`,
      100,
      true
    );

    return { encryptionAvailable, activeProfile };
  });

  ipcMain.handle('profiles:list', () => db.getProfiles());
  ipcMain.handle('profiles:getActive', () => db.getActiveProfile());
  ipcMain.handle('profiles:create', (_e, raw) => {
    const parsed = ProfileCreateSchema.parse(raw);
    return db.createProfile(parsed.name, parsed.mode);
  });
  ipcMain.handle('profiles:setActive', (_e, id: string) => {
    const validId = z.string().uuid().parse(id);
    db.setActiveProfile(validId);
    return db.getActiveProfile();
  });
  ipcMain.handle('profiles:delete', (_e, id: string) => {
    const validId = z.string().uuid().parse(id);
    return db.deleteProfile(validId);
  });

  ipcMain.handle('devices:list', (_e, profileId: string) => {
    const validId = z.string().uuid().parse(profileId);
    return db.getDevices(validId);
  });
  ipcMain.handle('devices:add', (_e, raw) => {
    const parsed = DeviceAddSchema.parse(raw);
    return db.addDevice(parsed);
  });
  ipcMain.handle('devices:rename', (_e, raw: { id: string; name: string }) => {
    const validId = z.string().uuid().parse(raw.id);
    const validName = z.string().trim().min(1).max(60).parse(raw.name);
    db.renameDevice(validId, validName);
    return true;
  });
  ipcMain.handle('devices:remove', (_e, id: string) => {
    const validId = z.string().uuid().parse(id);
    db.removeDevice(validId);
    return true;
  });

    // Windows 11 Nativo
  ipcMain.handle('win32:command', async (_e, action: Win32Action) => {
    const res = await windowsService.executeAction(action);
    if (res.ok) db.log('INFO', 'WIN32_LOCAL', `Ação Windows executada: ${action}`);
    return res;
  });
  ipcMain.handle('win32:listen', () => windowsService.listenOnce());
  ipcMain.handle('win32:launch', async (_e, appName: string) => {
    const res = await windowsService.launchApp(appName);
    if (res.ok) db.log('INFO', 'WIN32_LOCAL', `Aplicação iniciada: ${res.appLabel}`);
    return res;
  });

  // Google Cast
  ipcMain.handle('cast:discover', async () => {
    db.log('INFO', 'GOOGLE_CAST', 'A pesquisar dispositivos Google Cast na rede local (mDNS)...');
    const found = await castService.discoverDevices(4000);
    db.log('INFO', 'GOOGLE_CAST', `Pesquisa concluída: ${found.length} dispositivo(s) encontrado(s).`);
    return found;
  });
  ipcMain.handle('cast:status', (_e, host: string) => castService.getStatus(z.string().min(3).parse(host)));
  ipcMain.handle('cast:volume', async (_e, raw: { host: string; percent: number }) => {
    const ok = await castService.setVolume(raw.host, raw.percent);
    if (ok) db.log('INFO', 'GOOGLE_CAST', `Volume alterado para ${raw.percent}% em ${raw.host}.`);
    return ok;
  });
  ipcMain.handle('cast:mute', async (_e, raw: { host: string; muted: boolean }) => {
    const ok = await castService.setMute(raw.host, raw.muted);
    if (ok) db.log('INFO', 'GOOGLE_CAST', `Mute (${raw.muted}) em ${raw.host}.`);
    return ok;
  });

  // Hisense VIDAA TV
  ipcMain.handle('vidaa:discover', async () => {
    db.log('INFO', 'HISENSE_VIDAA', 'A procurar Smart TVs Hisense VIDAA na rede local...');
    const found = await vidaaService.discoverTvs(3500);
    db.log('INFO', 'HISENSE_VIDAA', `Pesquisa VIDAA concluída: ${found.length} TV(s) detetada(s).`);
    return found;
  });
  ipcMain.handle('vidaa:status', (_e, endpoint: string) => {
    const host = endpoint.split('|')[0];
    return vidaaService.checkOnline(host);
  });
  ipcMain.handle('vidaa:command', async (_e, raw: { endpoint: string; command: string }) => {
    const [host, mac] = raw.endpoint.split('|');
    if (raw.command === 'wake' && mac) {
      const ok = await vidaaService.wakeOnLan(mac);
      db.log('INFO', 'HISENSE_VIDAA', `Wake-on-LAN enviado para ${mac} (${ok ? 'OK' : 'Falha'}).`);
      return { ok, error: ok ? undefined : 'MAC inválido para Wake-on-LAN.' };
    }
    const res = await vidaaService.sendCommand(host, raw.command);
    if (res.ok) db.log('INFO', 'HISENSE_VIDAA', `Comando "${raw.command}" enviado para ${host}.`);
    return res;
  });
  ipcMain.handle('vidaa:importCert', () => vidaaService.importCertFiles());
  ipcMain.handle('vidaa:pin', async (_e, raw: { endpoint: string; pin: string }) => {
    const host = raw.endpoint.split('|')[0];
    const res = await vidaaService.submitPin(host, raw.pin);
    if (res.ok) db.log('INFO', 'HISENSE_VIDAA', `PIN de emparelhamento enviado para ${host}.`);
    return res;
  });

  // Spotify
  ipcMain.handle('spotify:config', () => ({
    clientId: spotifyService.getClientId(),
    connected: spotifyService.isConnected()
  }));
  ipcMain.handle('spotify:connect', (_e, clientId: string) => spotifyService.startAuthFlow(clientId));
  ipcMain.handle('spotify:disconnect', () => {
    spotifyService.disconnect();
    return true;
  });
  ipcMain.handle('spotify:state', () => spotifyService.getPlaybackState());
  ipcMain.handle('spotify:control', (_e, raw: { action: 'play' | 'pause' | 'next' | 'previous'; deviceId?: string }) =>
    spotifyService.control(raw.action, raw.deviceId)
  );
  ipcMain.handle('spotify:playUri', (_e, uri: string) => spotifyService.playTrackUri(z.string().min(5).parse(uri)));
  ipcMain.handle('spotify:volume', (_e, percent: number) => spotifyService.setVolume(percent));
  ipcMain.handle('spotify:transfer', (_e, deviceId: string) => spotifyService.transferPlayback(deviceId));

  // Automatizações
  ipcMain.handle('automations:list', (_e, profileId: string) => {
    const validId = z.string().uuid().parse(profileId);
    return db.getAutomations(validId);
  });
  ipcMain.handle('automations:save', (_e, raw) => {
    const parsed = AutomationSaveSchema.parse(raw);
    return db.saveAutomation(parsed);
  });
  ipcMain.handle('automations:toggle', (_e, raw: { id: string; enabled: boolean }) => {
    const validId = z.string().uuid().parse(raw.id);
    db.toggleAutomation(validId, Boolean(raw.enabled));
    return true;
  });
  ipcMain.handle('automations:delete', (_e, id: string) => {
    const validId = z.string().uuid().parse(id);
    db.deleteAutomation(validId);
    return true;
  });

  ipcMain.handle('system:status', () => ({
    platform: os.platform(),
    release: os.release(),
    hostname: os.hostname(),
    uptimeSeconds: Math.floor(os.uptime()),
    dpapiReady: safeStorage.isEncryptionAvailable(),
    aiProviderConfigured: false,
    voiceEngineState: 'standby-phase3',
    spotifyConnected: spotifyService.isConnected()
  }));

  ipcMain.handle('system:logs', () => db.getAuditLogs(60));

      ipcMain.handle('assistant:intent', async (_e, rawText: string) => executeVoiceIntent(rawText));
}

/** Cada instalação tem o seu próprio código para os comandos de voz. Fica só neste computador, em voice-token.txt. */
function getVoiceToken(): string {
  let token = db.getSetting('voice_token');
  if (!token) {
    token = crypto.randomBytes(24).toString('hex');
    db.setSetting('voice_token', token);
    fs.writeFileSync(path.join(app.getPath('userData'), 'voice-token.txt'), token, 'utf8');
  }
  return token;
}

function sameToken(given: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function executeVoiceIntent(rawText: string) {
  const query = z.string().trim().min(1).max(300).parse(rawText);
  const normalized = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const activeProfile = db.getActiveProfile();
  const devices = db.getDevices(activeProfile.id);
  const automations = db.getAutomations(activeProfile.id).filter((a) => a.enabled === 1);

  db.log('INFO', 'VOICE_ROUTER', `Comando recebido: "${query}"`);

  for (const auto of automations) {
    const triggers: string[] = JSON.parse(auto.triggers_json);
    if (triggers.some((t) => normalized.includes(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')))) {
      const actions: Array<{ deviceId: string; command: string }> = JSON.parse(auto.actions_json);
      for (const act of actions) {
        const dev = devices.find((d) => d.id === act.deviceId);
        if (dev?.protocol === 'google-cast') {
          if (act.command === 'mute') await castService.setMute(dev.endpoint, true);
          if (act.command === 'dim_20') await castService.setVolume(dev.endpoint, 20);
        } else if (dev?.protocol === 'hisense-vidaa') {
          const [host] = dev.endpoint.split('|');
          if (act.command === 'mute') await vidaaService.sendCommand(host, 'mute');
        }
      }
      return { mode: 'voice-router', matched: true, reply: `Rotina "${auto.name}" executada.` };
    }
  }

  const tv = devices.find((d) => d.protocol === 'hisense-vidaa');
  const nest = devices.find((d) => d.protocol === 'google-cast');

  if (normalized.includes('tv') || normalized.includes('televisao')) {
    if (!tv) return { mode: 'voice-router', matched: false, reply: 'Nenhuma TV Hisense configurada.' };
    const host = tv.endpoint.split('|')[0];
    if (normalized.includes('aumentar') || normalized.includes('subir') || normalized.includes('mais')) {
      await vidaaService.sendCommand(host, 'vol_up');
      return { mode: 'voice-router', matched: true, reply: 'Volume da TV aumentado.' };
    }
    if (normalized.includes('baixar') || normalized.includes('diminuir') || normalized.includes('menos')) {
      await vidaaService.sendCommand(host, 'vol_down');
      return { mode: 'voice-router', matched: true, reply: 'Volume da TV diminuído.' };
    }
    if (normalized.includes('silenciar') || normalized.includes('mutar') || normalized.includes('sem som')) {
      await vidaaService.sendCommand(host, 'mute');
      return { mode: 'voice-router', matched: true, reply: 'Som da TV alternado.' };
    }
  }

  if (normalized.includes('coluna') || normalized.includes('nest') || normalized.includes('google')) {
    if (!nest) return { mode: 'voice-router', matched: false, reply: 'Nenhuma Google Nest Mini configurada.' };
    const st = await castService.getStatus(nest.endpoint);
    if (normalized.includes('aumentar') || normalized.includes('subir')) {
      const next = Math.min(100, (st.volume ?? 40) + 15);
      await castService.setVolume(nest.endpoint, next);
      return { mode: 'voice-router', matched: true, reply: `Volume da coluna ajustado para ${next}%.` };
    }
    if (normalized.includes('baixar') || normalized.includes('diminuir')) {
      const next = Math.max(0, (st.volume ?? 40) - 15);
      await castService.setVolume(nest.endpoint, next);
      return { mode: 'voice-router', matched: true, reply: `Volume da coluna ajustado para ${next}%.` };
    }
    if (normalized.includes('silenciar') || normalized.includes('mutar')) {
      await castService.setMute(nest.endpoint, !st.muted);
      return { mode: 'voice-router', matched: true, reply: 'Mute da coluna alternado.' };
    }
  }

  if (normalized.includes('bloquear')) {
    await windowsService.executeAction('lock');
    return { mode: 'voice-router', matched: true, reply: 'A bloquear o computador.' };
  }
  if (normalized.startsWith('abrir ')) {
    const target = normalized.replace('abrir ', '').trim();
    const res = await windowsService.launchApp(target);
    return {
      mode: 'voice-router',
      matched: res.ok,
      reply: res.ok ? `A abrir ${res.appLabel}.` : res.error || 'Aplicação não encontrada.'
    };
  }
  if (normalized.includes('pc') || normalized.includes('computador') || normalized.includes('som') || normalized.includes('volume')) {
    if (normalized.includes('silenciar') || normalized.includes('mutar')) {
      await windowsService.executeAction('mute');
      return { mode: 'voice-router', matched: true, reply: 'Som do PC silenciado/ativado.' };
    }
    if (normalized.includes('aumentar') || normalized.includes('subir')) {
      await windowsService.executeAction('vol_up');
      return { mode: 'voice-router', matched: true, reply: 'Volume do PC aumentado.' };
    }
    if (normalized.includes('baixar') || normalized.includes('diminuir')) {
      await windowsService.executeAction('vol_down');
      return { mode: 'voice-router', matched: true, reply: 'Volume do PC diminuído.' };
    }
  }

  if (normalized.includes('pausa') || normalized.includes('parar musica')) {
    const res = await spotifyService.control('pause');
    return { mode: 'spotify-api', matched: true, reply: res.ok ? 'Música pausada.' : res.error || 'Erro Spotify.' };
  }
  if (normalized.includes('musica') || normalized.includes('tocar') || normalized.includes('play')) {
    const res = await spotifyService.control('play');
    return { mode: 'spotify-api', matched: true, reply: res.ok ? 'A tocar música.' : res.error || 'Erro Spotify.' };
  }

  return { mode: 'voice-router', matched: false, reply: `Comando não reconhecido: "${query}"` };
}

function startVoiceWebhookServer(): void {
  const voiceToken = getVoiceToken();
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1:4789');
      if (url.pathname !== '/voice') {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Rota inválida' }));
        return;
      }

      const token = url.searchParams.get('token') || '';
      if (!sameToken(token, voiceToken)) {
        db.log('WARN', 'VOICE_WEBHOOK', 'Tentativa de acesso rejeitada (token inválido).');
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Não autorizado' }));
        return;
      }

      const cmd = url.searchParams.get('cmd') || '';
      if (!cmd.trim()) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Parâmetro cmd em falta' }));
        return;
      }

      const result = await executeVoiceIntent(cmd);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ...result }));
    } catch (err: any) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Erro interno' }));
    }
  });

  server.on('error', (err) => db.log('WARN', 'VOICE_WEBHOOK', `Recetor de voz desligado: ${err.message}`));
  server.listen(4789, '127.0.0.1', () => {
    db.log('INFO', 'VOICE_WEBHOOK', 'Recetor Ok Google ativo na porta 4789.');
  });
}

app.whenReady().then(async () => {
  db = new TzzDatabase();
  await db.init();
  castService = new CastService();
  spotifyService = new SpotifyService(db);
  vidaaService = new VidaaService();
  windowsService = new WindowsService();

  registerIpcHandlers();
  startVoiceWebhookServer();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
