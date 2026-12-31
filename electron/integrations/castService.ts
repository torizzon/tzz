import Bonjour from 'bonjour-service';
import { Client } from 'castv2-client';

export interface DiscoveredCastDevice {
  name: string;
  host: string;
  port: number;
  model: string;
  id: string;
}

export class CastService {
  public async discoverDevices(timeoutMs = 4000): Promise<DiscoveredCastDevice[]> {
    return new Promise((resolve) => {
      const bonjour = new Bonjour();
      const found = new Map<string, DiscoveredCastDevice>();

      const browser = bonjour.find({ type: 'googlecast' }, (service) => {
        const ip = service.addresses?.find((addr) => addr.includes('.')) || service.referer?.address;
        if (!ip) return;

        const txt = (service.txt || {}) as Record<string, string>;
        const friendlyName = txt.fn || service.name || 'Google Cast Device';
        const model = txt.md || 'Google Nest / Cast';
        const id = txt.id || ip;

        found.set(ip, {
          name: friendlyName,
          host: ip,
          port: service.port || 8009,
          model,
          id
        });
      });

      setTimeout(() => {
        browser.stop();
        bonjour.destroy();
        resolve(Array.from(found.values()));
      }, timeoutMs);
    });
  }

  public async getStatus(host: string): Promise<{ online: boolean; volume: number; muted: boolean; app?: string }> {
    return new Promise((resolve) => {
      const client = new Client();
      const timer = setTimeout(() => {
        try { client.close(); } catch {}
        resolve({ online: false, volume: 0, muted: false });
      }, 3500);

      client.on('error', () => {
        clearTimeout(timer);
        try { client.close(); } catch {}
        resolve({ online: false, volume: 0, muted: false });
      });

      client.connect(host, () => {
        client.getStatus((err: Error | null, status: { volume?: { level?: number; muted?: boolean }; applications?: Array<{ displayName?: string }> }) => {
          clearTimeout(timer);
          try { client.close(); } catch {}
          if (err || !status) {
            resolve({ online: false, volume: 0, muted: false });
            return;
          }
          resolve({
            online: true,
            volume: Math.round((status.volume?.level ?? 0.5) * 100),
            muted: Boolean(status.volume?.muted),
            app: status.applications?.[0]?.displayName
          });
        });
      });
    });
  }

  public async setVolume(host: string, percent: number): Promise<boolean> {
    const level = Math.max(0, Math.min(1, percent / 100));
    return new Promise((resolve) => {
      const client = new Client();
      const timer = setTimeout(() => {
        try { client.close(); } catch {}
        resolve(false);
      }, 3500);

      client.on('error', () => {
        clearTimeout(timer);
        resolve(false);
      });

      client.connect(host, () => {
        client.setVolume({ level }, (err: Error | null) => {
          clearTimeout(timer);
          try { client.close(); } catch {}
          resolve(!err);
        });
      });
    });
  }

  public async setMute(host: string, muted: boolean): Promise<boolean> {
    return new Promise((resolve) => {
      const client = new Client();
      const timer = setTimeout(() => {
        try { client.close(); } catch {}
        resolve(false);
      }, 3500);

      client.on('error', () => {
        clearTimeout(timer);
        resolve(false);
      });

      client.connect(host, () => {
        client.setVolume({ muted }, (err: Error | null) => {
          clearTimeout(timer);
          try { client.close(); } catch {}
          resolve(!err);
        });
      });
    });
  }
}