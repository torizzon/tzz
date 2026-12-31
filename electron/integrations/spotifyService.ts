import http from 'node:http';
import crypto from 'node:crypto';
import { shell, safeStorage } from 'electron';
import { TzzDatabase } from '../database/db';

const REDIRECT_URI = 'http://127.0.0.1:8888/callback';
const SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing'
].join(' ');

export interface SpotifyQueueTrack {
  id: string;
  uri: string;
  name: string;
  artist: string;
  albumArt?: string;
  durationMs: number;
}

export interface SpotifyPlaybackState {
  connected: boolean;
  isPlaying: boolean;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  albumArt?: string;
  progressMs?: number;
  durationMs?: number;
  activeDeviceId?: string;
  activeDeviceName?: string;
  volumePercent?: number;
  queue: SpotifyQueueTrack[];
  devices: Array<{
    id: string;
    name: string;
    type: string;
    is_active: boolean;
    volume_percent: number;
  }>;
  error?: string;
}

export class SpotifyService {
  private db: TzzDatabase;
  private authServer: http.Server | null = null;

  constructor(db: TzzDatabase) {
    this.db = db;
  }

  private encryptSecret(plain: string): string {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.encryptString(plain).toString('base64');
    }
    return plain;
  }

  private decryptSecret(cipher: string): string {
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(cipher, 'base64'));
    }
    return cipher;
  }

  public getClientId(): string {
    return this.db.getSetting('spotify_client_id') || '';
  }

  public isConnected(): boolean {
    return Boolean(this.db.getSetting('spotify_refresh_token'));
  }

  public disconnect(): void {
    this.db.deleteSetting('spotify_access_token');
    this.db.deleteSetting('spotify_refresh_token');
    this.db.deleteSetting('spotify_expires_at');
    this.db.log('WARN', 'SPOTIFY', 'Conta Spotify desligada e tokens removidos.');
  }

  public async startAuthFlow(clientId: string): Promise<boolean> {
    const cleanClientId = clientId.trim();
    if (!cleanClientId) throw new Error('Client ID inválido.');

    this.db.setSetting('spotify_client_id', cleanClientId);

    const codeVerifier = crypto.randomBytes(64).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const state = crypto.randomBytes(16).toString('hex');

    if (this.authServer) {
      try { this.authServer.close(); } catch {}
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        try { this.authServer?.close(); } catch {}
        reject(new Error('Tempo limite de autenticação excedido (2 minutos).'));
      }, 120000);

      this.authServer = http.createServer(async (req, res) => {
        if (!req.url?.startsWith('/callback')) return;

        const url = new URL(req.url, 'http://127.0.0.1:8888');
        const code = url.searchParams.get('code');
        const returnedState = url.searchParams.get('state');
        const error = url.searchParams.get('error');

        if (error || !code || returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h2>Autenticação cancelada ou inválida. Podes fechar esta janela.</h2>');
          clearTimeout(timeout);
          this.authServer?.close();
          reject(new Error(error || 'Falha na validação OAuth.'));
          return;
        }

        try {
          const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: cleanClientId,
              grant_type: 'authorization_code',
              code,
              redirect_uri: REDIRECT_URI,
              code_verifier: codeVerifier
            })
          });

          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
            error_description?: string;
          };

          if (!tokenRes.ok || !tokenData.access_token || !tokenData.refresh_token) {
            throw new Error(tokenData.error_description || 'Erro ao obter tokens do Spotify.');
          }

          this.saveTokens(tokenData.access_token, tokenData.refresh_token, tokenData.expires_in || 3600);
          this.db.log('INFO', 'SPOTIFY', 'Conta Spotify autenticada com sucesso via PKCE + DPAPI.');

          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            '<body style="background:#050505;color:#f5f5f5;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;"><h3>tzz — Spotify ligado com sucesso. Podes fechar este separador.</h3></body>'
          );

          clearTimeout(timeout);
          this.authServer?.close();
          resolve(true);
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('Erro interno ao concluir autenticação.');
          clearTimeout(timeout);
          this.authServer?.close();
          reject(err);
        }
      });

      this.authServer.listen(8888, '127.0.0.1', () => {
        const authUrl = new URL('https://accounts.spotify.com/authorize');
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('client_id', cleanClientId);
        authUrl.searchParams.set('scope', SCOPES);
        authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
        authUrl.searchParams.set('state', state);
        authUrl.searchParams.set('code_challenge_method', 'S256');
        authUrl.searchParams.set('code_challenge', codeChallenge);

        shell.openExternal(authUrl.toString());
      });
    });
  }

  private saveTokens(accessToken: string, refreshToken: string, expiresInSeconds: number): void {
    const expiresAt = Date.now() + (expiresInSeconds - 60) * 1000;
    this.db.setSetting('spotify_access_token', this.encryptSecret(accessToken));
    this.db.setSetting('spotify_refresh_token', this.encryptSecret(refreshToken));
    this.db.setSetting('spotify_expires_at', String(expiresAt));
  }

  private async getValidAccessToken(): Promise<string | null> {
    const encAccess = this.db.getSetting('spotify_access_token');
    const encRefresh = this.db.getSetting('spotify_refresh_token');
    const expiresAt = Number(this.db.getSetting('spotify_expires_at') || '0');
    const clientId = this.getClientId();

    if (!encRefresh || !clientId) return null;

    if (encAccess && Date.now() < expiresAt) {
      return this.decryptSecret(encAccess);
    }

    const refreshToken = this.decryptSecret(encRefresh);
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: clientId
      })
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };

    this.saveTokens(data.access_token, data.refresh_token || refreshToken, data.expires_in || 3600);
    return data.access_token;
  }

  public async getPlaybackState(): Promise<SpotifyPlaybackState> {
    const token = await this.getValidAccessToken();
    if (!token) {
      return { connected: false, isPlaying: false, queue: [], devices: [] };
    }

    const [playerRes, devicesRes, queueRes] = await Promise.all([
      fetch('https://api.spotify.com/v1/me/player', {
        headers: { Authorization: `Bearer ${token}` }
      }),
      fetch('https://api.spotify.com/v1/me/player/devices', {
        headers: { Authorization: `Bearer ${token}` }
      }),
      fetch('https://api.spotify.com/v1/me/player/queue', {
        headers: { Authorization: `Bearer ${token}` }
      })
    ]);

    let devices: SpotifyPlaybackState['devices'] = [];
    if (devicesRes.ok) {
      const devJson = (await devicesRes.json()) as { devices?: SpotifyPlaybackState['devices'] };
      devices = devJson.devices || [];
    }

    let queue: SpotifyQueueTrack[] = [];
    if (queueRes.ok) {
      const qJson = (await queueRes.json()) as {
        queue?: Array<{
          id?: string;
          uri?: string;
          name?: string;
          duration_ms?: number;
          artists?: Array<{ name: string }>;
          album?: { images?: Array<{ url: string }> };
        }>;
      };
      const seen = new Set<string>();
      for (const item of qJson.queue || []) {
        if (!item.uri || !item.name || seen.has(item.uri)) continue;
        seen.add(item.uri);
        queue.push({
          id: item.id || item.uri,
          uri: item.uri,
          name: item.name,
          artist: item.artists?.map((a) => a.name).join(', ') || 'Artista desconhecido',
          albumArt: item.album?.images?.[0]?.url,
          durationMs: item.duration_ms || 0
        });
        if (queue.length >= 12) break;
      }
    }

    if (playerRes.status === 204) {
      return { connected: true, isPlaying: false, queue, devices };
    }

    if (!playerRes.ok) {
      return { connected: true, isPlaying: false, queue, devices, error: `Spotify API HTTP ${playerRes.status}` };
    }

    const data = (await playerRes.json()) as {
      is_playing?: boolean;
      progress_ms?: number;
      device?: { id?: string; name?: string; volume_percent?: number };
      item?: {
        name?: string;
        duration_ms?: number;
        artists?: Array<{ name: string }>;
        album?: { name?: string; images?: Array<{ url: string }> };
      };
    };

    return {
      connected: true,
      isPlaying: Boolean(data.is_playing),
      trackName: data.item?.name,
      artistName: data.item?.artists?.map((a) => a.name).join(', '),
      albumName: data.item?.album?.name,
      albumArt: data.item?.album?.images?.[0]?.url,
      progressMs: data.progress_ms,
      durationMs: data.item?.duration_ms,
      activeDeviceId: data.device?.id,
      activeDeviceName: data.device?.name,
      volumePercent: data.device?.volume_percent,
      queue,
      devices
    };
  }

  public async control(action: 'play' | 'pause' | 'next' | 'previous', deviceId?: string): Promise<{ ok: boolean; error?: string }> {
    const token = await this.getValidAccessToken();
    if (!token) return { ok: false, error: 'Não autenticado.' };

    const query = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
    const method = action === 'next' || action === 'previous' ? 'POST' : 'PUT';
    const res = await fetch(`https://api.spotify.com/v1/me/player/${action}${query}`, {
      method,
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) {
      if (res.status === 403) return { ok: false, error: 'A API do Spotify exige conta Premium para comandos remotos.' };
      if (res.status === 404) return { ok: false, error: 'Nenhum dispositivo Spotify ativo encontrado.' };
      return { ok: false, error: `Erro Spotify (${res.status})` };
    }
    return { ok: true };
  }

  public async playTrackUri(uri: string): Promise<{ ok: boolean; error?: string }> {
    const token = await this.getValidAccessToken();
    if (!token) return { ok: false, error: 'Não autenticado.' };

    const res = await fetch('https://api.spotify.com/v1/me/player/play', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ uris: [uri] })
    });

    if (!res.ok) {
      if (res.status === 403) return { ok: false, error: 'Conta Spotify Premium necessária para selecionar faixas.' };
      return { ok: false, error: `Erro ao iniciar faixa (${res.status})` };
    }
    return { ok: true };
  }

  public async setVolume(percent: number): Promise<boolean> {
    const token = await this.getValidAccessToken();
    if (!token) return false;
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const res = await fetch(`https://api.spotify.com/v1/me/player/volume?volume_percent=${clamped}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` }
    });
    return res.ok;
  }

  public async transferPlayback(deviceId: string): Promise<boolean> {
    const token = await this.getValidAccessToken();
    if (!token) return false;
    const res = await fetch('https://api.spotify.com/v1/me/player', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ device_ids: [deviceId], play: true })
    });
    return res.ok;
  }
}