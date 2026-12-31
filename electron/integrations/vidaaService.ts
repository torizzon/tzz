import dgram from 'node:dgram';
import net from 'node:net';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { exec } from 'node:child_process';
import { app, dialog } from 'electron';
import mqtt, { MqttClient } from 'mqtt';
// @ts-ignore
import forge from 'node-forge';

export interface DiscoveredVidaaTv {
  name: string;
  host: string;
  mac?: string;
}

const VIDAA_KEYS: Record<string, string> = {
  power: 'KEY_POWER',
  vol_up: 'KEY_VOLUMEUP',
  vol_down: 'KEY_VOLUMEDOWN',
  mute: 'KEY_MUTE',
  up: 'KEY_UP',
  down: 'KEY_DOWN',
  left: 'KEY_LEFT',
  right: 'KEY_RIGHT',
  ok: 'KEY_OK',
  back: 'KEY_RETURNS',
  home: 'KEY_HOME',
  netflix: 'KEY_NETFLIX',
  youtube: 'KEY_YOUTUBE',
  prime: 'KEY_AMAZON'
};

const KNOWN_P12_PASSWORDS = [
  'multimqttservice',
  'hisenseservice',
  'hisense',
  'vidaa',
  '123456',
  '12345678',
  '000000',
  'client_mobile_android',
  'rcm',
  'admin',
  'password',
  ''
];

export class VidaaService {
  private certsDir: string;
  private sessions = new Map<string, { client: MqttClient; needsPin: boolean }>();
  private muteState = new Map<string, boolean>();

  constructor() {
    this.certsDir = path.join(app.getPath('userData'), 'certs');
    if (!fs.existsSync(this.certsDir)) {
      fs.mkdirSync(this.certsDir, { recursive: true });
    }
  }

  private extractPemFromP12(p12Buffer: Buffer): { cert: string; key: string } | null {
    const p12Der = p12Buffer.toString('binary');
    for (const pwd of KNOWN_P12_PASSWORDS) {
      try {
        const p12Asn1 = forge.asn1.fromDer(p12Der);
        const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, pwd);

        const certBags =
          p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
        const shroudedBags =
          p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
            forge.pki.oids.pkcs8ShroudedKeyBag
          ] || [];
        const rawKeyBags =
          p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || [];

        const keys = [...shroudedBags, ...rawKeyBags];
        if (certBags[0]?.cert && keys[0]?.key) {
          return {
            cert: forge.pki.certificateToPem(certBags[0].cert),
            key: forge.pki.privateKeyToPem(keys[0].key)
          };
        }
      } catch {
        // Tenta a próxima palavra-passe
      }
    }
    return null;
  }

  public async importCertFiles(): Promise<{ ok: boolean; error?: string }> {
    const result = await dialog.showOpenDialog({
      title: 'Seleciona o ficheiro client_mobile_android ou os ficheiros .crt/.key',
      properties: ['openFile', 'multiSelections']
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, error: 'Seleção cancelada.' };
    }

    if (result.filePaths.length === 1) {
      const p12Buffer = fs.readFileSync(result.filePaths[0]);
      const extracted = this.extractPemFromP12(p12Buffer);
      if (!extracted) {
        return {
          ok: false,
          error: 'Chave do .p12 desconhecida. Experimenta o APK da app "Hisense RemoteNOW" (que usa .pem/.crt).'
        };
      }
      fs.writeFileSync(path.join(this.certsDir, 'vidaa.crt'), extracted.cert, 'utf8');
      fs.writeFileSync(path.join(this.certsDir, 'vidaa.key'), extracted.key, 'utf8');
      this.closeAllSessions();
      return { ok: true };
    }

    let certContent = '';
    let keyContent = '';
    for (const file of result.filePaths) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('BEGIN CERTIFICATE')) certContent = content;
      if (content.includes('PRIVATE KEY')) keyContent = content;
    }

    if (!certContent || !keyContent) {
      return { ok: false, error: 'Seleciona o ficheiro client_mobile_android ou o par .crt + .key.' };
    }

    fs.writeFileSync(path.join(this.certsDir, 'vidaa.crt'), certContent, 'utf8');
    fs.writeFileSync(path.join(this.certsDir, 'vidaa.key'), keyContent, 'utf8');
    this.closeAllSessions();
    return { ok: true };
  }

  private closeAllSessions(): void {
    for (const s of this.sessions.values()) {
      try { s.client.end(true); } catch {}
    }
    this.sessions.clear();
  }

  private getTlsOptions(): { key: string; cert: string } | null {
    const certPath = path.join(this.certsDir, 'vidaa.crt');
    const keyPath = path.join(this.certsDir, 'vidaa.key');
    if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
      return {
        cert: fs.readFileSync(certPath, 'utf8'),
        key: fs.readFileSync(keyPath, 'utf8')
      };
    }
    return null;
  }

  public async discoverTvs(timeoutMs = 3500): Promise<DiscoveredVidaaTv[]> {
    return new Promise((resolve) => {
      const socket = dgram.createSocket('udp4');
      const found = new Map<string, DiscoveredVidaaTv>();

      const ssdpQuery = Buffer.from(
        [
          'M-SEARCH * HTTP/1.1',
          'HOST: 239.255.255.250:1900',
          'MAN: "ssdp:discover"',
          'MX: 2',
          'ST: urn:schemas-upnp-org:device:MediaRenderer:1',
          '',
          ''
        ].join('\r\n')
      );

      socket.on('message', async (msg, rinfo) => {
        const text = msg.toString('utf8');
        if (
          text.toLowerCase().includes('hisense') ||
          text.toLowerCase().includes('vidaa') ||
          text.includes(':38400/') ||
          text.includes(':56789/')
        ) {
          if (!found.has(rinfo.address)) {
            const mac = await this.resolveMacFromArp(rinfo.address);
            found.set(rinfo.address, {
              name: 'Hisense VIDAA TV',
              host: rinfo.address,
              mac
            });
          }
        }
      });

      socket.bind(() => {
        try {
          socket.send(ssdpQuery, 0, ssdpQuery.length, 1900, '239.255.255.250');
        } catch {}
      });

      setTimeout(() => {
        try { socket.close(); } catch {}
        resolve(Array.from(found.values()));
      }, timeoutMs);
    });
  }

  public async resolveMacFromArp(ip: string): Promise<string | undefined> {
    return new Promise((resolve) => {
      exec(`arp -a ${ip}`, (err, stdout) => {
        if (err || !stdout) {
          resolve(undefined);
          return;
        }
        const match = stdout.match(/([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}/);
        resolve(match ? match[0].replace(/-/g, ':').toUpperCase() : undefined);
      });
    });
  }

  public async checkOnline(host: string): Promise<boolean> {
    const checkPort = (port: number): Promise<boolean> =>
      new Promise((resolve) => {
        const socket = new net.Socket();
        socket.setTimeout(1500);
        socket.on('connect', () => {
          socket.destroy();
          resolve(true);
        });
        socket.on('timeout', () => {
          socket.destroy();
          resolve(false);
        });
        socket.on('error', () => {
          socket.destroy();
          resolve(false);
        });
        socket.connect(port, host);
      });

    const [p38400, p36669] = await Promise.all([checkPort(38400), checkPort(36669)]);
    return p38400 || p36669;
  }

  public async wakeOnLan(macAddress: string): Promise<boolean> {
    const cleanMac = macAddress.replace(/[^0-9a-fA-F]/g, '');
    if (cleanMac.length !== 12) return false;

    const macBytes = Buffer.from(cleanMac, 'hex');
    const packet = Buffer.alloc(6 + 16 * 6, 0xff);
    for (let i = 0; i < 16; i++) {
      macBytes.copy(packet, 6 + i * 6);
    }

    return new Promise((resolve) => {
      const client = dgram.createSocket('udp4');
      client.bind(() => {
        client.setBroadcast(true);
        client.send(packet, 0, packet.length, 9, '255.255.255.255', (err) => {
          client.close();
          resolve(!err);
        });
      });
    });
  }

  private sendUpnpSoap(
    host: string,
    controlPath: string,
    serviceType: string,
    actionName: string,
    bodyXml: string
  ): Promise<{ ok: boolean; status: number; body: string }> {
    return new Promise((resolve) => {
      const envelope = `<?xml version="1.0" encoding="utf-8"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
  <s:Body>
    <u:${actionName} xmlns:u="${serviceType}">
      ${bodyXml}
    </u:${actionName}>
  </s:Body>
</s:Envelope>`;

      const req = http.request(
        {
          hostname: host,
          port: 38400,
          path: controlPath,
          method: 'POST',
          timeout: 2500,
          headers: {
            'Content-Type': 'text/xml; charset="utf-8"',
            'Content-Length': Buffer.byteLength(envelope),
            SOAPACTION: `"${serviceType}#${actionName}"`
          }
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            const status = res.statusCode ?? 500;
            resolve({ ok: status >= 200 && status < 300, status, body: data });
          });
        }
      );

      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, status: 408, body: 'Timeout UPnP' });
      });

      req.on('error', (err) => {
        resolve({ ok: false, status: 500, body: err.message });
      });

      req.write(envelope);
      req.end();
    });
  }

  private async getUpnpVolume(host: string): Promise<number> {
    const res = await this.sendUpnpSoap(
      host,
      '/upnp/control/mingusrcr',
      'urn:schemas-upnp-org:service:RenderingControl:1',
      'GetVolume',
      '<InstanceID>0</InstanceID><Channel>Master</Channel>'
    );
    const match = res.body.match(/<CurrentVolume>(\d+)<\/CurrentVolume>/i);
    return match ? parseInt(match[1], 10) : 15;
  }

  private async tryUpnpCommand(
    host: string,
    command: string
  ): Promise<{ handled: boolean; ok: boolean; error?: string }> {
    const cmd = command.toLowerCase();

    if (cmd === 'vol_up' || cmd === 'vol_down') {
      const current = await this.getUpnpVolume(host);
      const next = cmd === 'vol_up' ? Math.min(100, current + 3) : Math.max(0, current - 3);
      const res = await this.sendUpnpSoap(
        host,
        '/upnp/control/mingusrcr',
        'urn:schemas-upnp-org:service:RenderingControl:1',
        'SetVolume',
        `<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredVolume>${next}</DesiredVolume>`
      );
      return {
        handled: true,
        ok: res.ok,
        error: res.ok ? undefined : `Erro UPnP Volume (HTTP ${res.status})`
      };
    }

    if (cmd === 'mute') {
      const nextMute = !(this.muteState.get(host) ?? false);
      const res = await this.sendUpnpSoap(
        host,
        '/upnp/control/mingusrcr',
        'urn:schemas-upnp-org:service:RenderingControl:1',
        'SetMute',
        `<InstanceID>0</InstanceID><Channel>Master</Channel><DesiredMute>${nextMute ? '1' : '0'}</DesiredMute>`
      );
      if (res.ok) this.muteState.set(host, nextMute);
      return {
        handled: true,
        ok: res.ok,
        error: res.ok ? undefined : `Erro UPnP Mute (HTTP ${res.status})`
      };
    }

    if (cmd === 'play' || cmd === 'pause' || cmd === 'stop') {
      const actionMap: Record<string, { name: string; args: string }> = {
        play: { name: 'Play', args: '<InstanceID>0</InstanceID><Speed>1</Speed>' },
        pause: { name: 'Pause', args: '<InstanceID>0</InstanceID>' },
        stop: { name: 'Stop', args: '<InstanceID>0</InstanceID>' }
      };
      const act = actionMap[cmd];
      const res = await this.sendUpnpSoap(
        host,
        '/upnp/control/mingusavtr',
        'urn:schemas-upnp-org:service:AVTransport:1',
        act.name,
        act.args
      );
      return {
        handled: true,
        ok: res.ok,
        error: res.ok ? undefined : `Erro UPnP ${act.name} (HTTP ${res.status})`
      };
    }

    return { handled: false, ok: false };
  }

  private getClientId(): string {
    return 'tzz_desktop_01';
  }

  private async ensureSession(host: string): Promise<{ client: MqttClient; needsPin: boolean }> {
    const existing = this.sessions.get(host);
    if (existing && existing.client.connected) {
      return existing;
    }

    const tlsOpts = this.getTlsOptions();
    if (!tlsOpts) {
      throw new Error('Este botão exige certificado. Usa Volume, Mute ou Ligar (WoL).');
    }

    const clientId = this.getClientId();

    return new Promise((resolve, reject) => {
      const client = mqtt.connect(`mqtts://${host}:36669`, {
        clientId,
        username: 'hisenseservice',
        password: 'multimqttservice',
        ...tlsOpts,
        rejectUnauthorized: false,
        keepalive: 30,
        connectTimeout: 4000
      });

      const sessionState = { client, needsPin: false };

      const timer = setTimeout(() => {
        try { client.end(true); } catch {}
        reject(new Error('A TV não respondeu dentro do tempo limite.'));
      }, 4500);

      client.on('message', (topic, payload) => {
        const text = payload.toString();
        if (topic.includes('authentication') && (text.includes('pin') || text.includes('"result":0') || text.includes('"authNum"'))) {
          sessionState.needsPin = true;
        }
      });

      client.on('connect', () => {
        clearTimeout(timer);
        client.subscribe(`/remoteapp/mobile/${clientId}/#`);
        client.subscribe('/remoteapp/mobile/broadcast/#');
        client.publish(`/remoteapp/tv/ui_service/${clientId}/actions/gettvstate`, '');

        this.sessions.set(host, sessionState);
        setTimeout(() => resolve(sessionState), 700);
      });

      client.on('error', (err) => {
        clearTimeout(timer);
        this.sessions.delete(host);
        try { client.end(true); } catch {}
        reject(new Error(`Erro TLS/MQTT: ${err.message}`));
      });

      client.on('close', () => {
        this.sessions.delete(host);
      });
    });
  }

    public async sendCommand(
    endpoint: string,
    command: string
  ): Promise<{ ok: boolean; needsPin?: boolean; error?: string }> {
    const [host, savedMac] = endpoint.split('|').map((s) => s.trim());
    const cmd = command.toLowerCase();

    // 0. Botão Power / Wake: acorda a TV via Wake-on-LAN
    if (cmd === 'power' || cmd === 'wake') {
      const mac = savedMac || (await this.resolveMacFromArp(host));
      if (!mac) {
        return {
          ok: false,
          error: 'MAC não encontrado. Remove a TV e volta a adicioná-la ou insere IP|MAC.'
        };
      }
      const wolOk = await this.wakeOnLan(mac);
      return {
        ok: wolOk,
        error: wolOk ? undefined : 'Falha ao enviar pacote Wake-on-LAN.'
      };
    }

    // 1. Volume e Media via UPnP local (porta 38400, sem certificado)
    const upnpResult = await this.tryUpnpCommand(host, cmd);
    if (upnpResult.handled) {
      return { ok: upnpResult.ok, error: upnpResult.error };
    }

    return { ok: false, error: 'Comando não suportado sem certificado.' };
  }

  public async submitPin(host: string, pin: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const session = await this.ensureSession(host);
      const clientId = this.getClientId();
      const payload = JSON.stringify({ authNum: pin.trim() });

      session.client.publish(`/remoteapp/tv/ui_service/${clientId}/actions/authenticationcode`, payload, { qos: 1 });
      session.needsPin = false;

      await new Promise((r) => setTimeout(r, 500));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }
}



