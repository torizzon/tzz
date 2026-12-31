import { contextBridge, ipcRenderer } from 'electron';

const api = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close')
  },
  boot: {
    runSequence: () => ipcRenderer.invoke('boot:run'),
    onProgress: (callback: (payload: { step: string; progress: number; ready: boolean }) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, data: { step: string; progress: number; ready: boolean }) =>
        callback(data);
      ipcRenderer.on('boot:progress', listener);
      return () => ipcRenderer.removeListener('boot:progress', listener);
    }
  },
  profiles: {
    list: () => ipcRenderer.invoke('profiles:list'),
    getActive: () => ipcRenderer.invoke('profiles:getActive'),
    create: (name: string, mode: 'simple' | 'advanced') => ipcRenderer.invoke('profiles:create', { name, mode }),
    setActive: (id: string) => ipcRenderer.invoke('profiles:setActive', id),
    delete: (id: string) => ipcRenderer.invoke('profiles:delete', id)
  },
  devices: {
    list: (profileId: string) => ipcRenderer.invoke('devices:list', profileId),
    add: (data: {
      profileId: string;
      name: string;
      type: 'tv' | 'audio' | 'lighting' | 'pc' | 'printer3d' | 'domotics' | 'console';
      protocol: string;
      endpoint: string;
    }) => ipcRenderer.invoke('devices:add', data),
    rename: (id: string, name: string) => ipcRenderer.invoke('devices:rename', { id, name }),
    remove: (id: string) => ipcRenderer.invoke('devices:remove', id),
    discoverCast: () => ipcRenderer.invoke('cast:discover'),
    castStatus: (host: string) => ipcRenderer.invoke('cast:status', host),
    castVolume: (host: string, percent: number) => ipcRenderer.invoke('cast:volume', { host, percent }),
    castMute: (host: string, muted: boolean) => ipcRenderer.invoke('cast:mute', { host, muted }),
    discoverVidaa: () => ipcRenderer.invoke('vidaa:discover'),
    vidaaStatus: (endpoint: string) => ipcRenderer.invoke('vidaa:status', endpoint),
    vidaaCommand: (endpoint: string, command: string) => ipcRenderer.invoke('vidaa:command', { endpoint, command }),
    vidaaImportCert: () => ipcRenderer.invoke('vidaa:importCert'),
    vidaaPin: (endpoint: string, pin: string) => ipcRenderer.invoke('vidaa:pin', { endpoint, pin })
  },
  automations: {
    list: (profileId: string) => ipcRenderer.invoke('automations:list', profileId),
    save: (data: {
      profileId: string;
      name: string;
      triggers: string[];
      actions: Array<{ deviceId: string; command: string }>;
    }) => ipcRenderer.invoke('automations:save', data),
    toggle: (id: string, enabled: boolean) => ipcRenderer.invoke('automations:toggle', { id, enabled }),
    delete: (id: string) => ipcRenderer.invoke('automations:delete', id)
  },
  spotify: {
    getConfig: () => ipcRenderer.invoke('spotify:config'),
    connect: (clientId: string) => ipcRenderer.invoke('spotify:connect', clientId),
    disconnect: () => ipcRenderer.invoke('spotify:disconnect'),
    getState: () => ipcRenderer.invoke('spotify:state'),
    control: (action: 'play' | 'pause' | 'next' | 'previous', deviceId?: string) =>
      ipcRenderer.invoke('spotify:control', { action, deviceId }),
    playUri: (uri: string) => ipcRenderer.invoke('spotify:playUri', uri),
    setVolume: (percent: number) => ipcRenderer.invoke('spotify:volume', percent),
    transfer: (deviceId: string) => ipcRenderer.invoke('spotify:transfer', deviceId)
  },
    win32: {
    command: (action: 'vol_up' | 'vol_down' | 'mute' | 'media_play_pause' | 'media_next' | 'media_prev' | 'lock' | 'sleep') =>
      ipcRenderer.invoke('win32:command', action),
    launch: (appName: string) => ipcRenderer.invoke('win32:launch', appName),
    listen: () => ipcRenderer.invoke('win32:listen')
  },
  system: {
    getStatus: () => ipcRenderer.invoke('system:status'),
    getLogs: () => ipcRenderer.invoke('system:logs'),
    executeLocalIntent: (text: string) => ipcRenderer.invoke('assistant:intent', text)
  }
};

contextBridge.exposeInMainWorld('tzz', api);

