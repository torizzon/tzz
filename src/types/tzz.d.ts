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

export interface DiscoveredCastDevice {
  name: string;
  host: string;
  port: number;
  model: string;
  id: string;
}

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

export interface SystemStatus {
  platform: string;
  release: string;
  hostname: string;
  uptimeSeconds: number;
  dpapiReady: boolean;
  aiProviderConfigured: boolean;
  voiceEngineState: string;
  spotifyConnected: boolean;
}

export type SectionId =
  | 'home'
  | 'assistant'
  | 'devices'
  | 'automations'
  | 'music'
  | 'integrations'
  | 'profiles'
  | 'settings';

declare global {
  interface Window {
    tzz: {
      window: {
        minimize: () => Promise<void>;
        maximize: () => Promise<void>;
        close: () => Promise<void>;
      };
      boot: {
        runSequence: () => Promise<{ encryptionAvailable: boolean; activeProfile: ProfileRecord }>;
        onProgress: (
          callback: (payload: { step: string; progress: number; ready: boolean }) => void
        ) => () => void;
      };
      profiles: {
        list: () => Promise<ProfileRecord[]>;
        getActive: () => Promise<ProfileRecord>;
        create: (name: string, mode: 'simple' | 'advanced') => Promise<ProfileRecord>;
        setActive: (id: string) => Promise<ProfileRecord>;
        delete: (id: string) => Promise<boolean>;
      };
      devices: {
        list: (profileId: string) => Promise<DeviceRecord[]>;
        add: (data: {
          profileId: string;
          name: string;
          type: DeviceRecord['type'];
          protocol: string;
          endpoint: string;
        }) => Promise<DeviceRecord>;
        rename: (id: string, name: string) => Promise<boolean>;
        remove: (id: string) => Promise<boolean>;
        discoverCast: () => Promise<DiscoveredCastDevice[]>;
        castStatus: (host: string) => Promise<{ online: boolean; volume: number; muted: boolean; app?: string }>;
        castVolume: (host: string, percent: number) => Promise<boolean>;
        castMute: (host: string, muted: boolean) => Promise<boolean>;
        discoverVidaa: () => Promise<Array<{ name: string; host: string; mac?: string }>>;
        vidaaStatus: (endpoint: string) => Promise<boolean>;
        vidaaCommand: (
          endpoint: string,
          command: string
        ) => Promise<{ ok: boolean; needsPin?: boolean; error?: string }>;
        vidaaImportCert: () => Promise<{ ok: boolean; error?: string }>;
        vidaaPin: (endpoint: string, pin: string) => Promise<{ ok: boolean; error?: string }>;
      };
      automations: {
        list: (profileId: string) => Promise<AutomationRecord[]>;
        save: (data: {
          profileId: string;
          name: string;
          triggers: string[];
          actions: Array<{ deviceId: string; command: string }>;
        }) => Promise<AutomationRecord>;
        toggle: (id: string, enabled: boolean) => Promise<boolean>;
        delete: (id: string) => Promise<boolean>;
      };
      spotify: {
        getConfig: () => Promise<{ clientId: string; connected: boolean }>;
        connect: (clientId: string) => Promise<boolean>;
        disconnect: () => Promise<boolean>;
        getState: () => Promise<SpotifyPlaybackState>;
        control: (
          action: 'play' | 'pause' | 'next' | 'previous',
          deviceId?: string
        ) => Promise<{ ok: boolean; error?: string }>;
        playUri: (uri: string) => Promise<{ ok: boolean; error?: string }>;
        setVolume: (percent: number) => Promise<boolean>;
        transfer: (deviceId: string) => Promise<boolean>;
      };
      system: {
        getStatus: () => Promise<SystemStatus>;
        getLogs: () => Promise<AuditLogRecord[]>;
        executeLocalIntent: (
          text: string
        ) => Promise<{ mode: string; matched: boolean; reply: string }>;
      };
    };
  }
}