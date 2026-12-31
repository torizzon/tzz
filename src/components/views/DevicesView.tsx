import React, { useEffect, useState } from 'react';
import {
  Plus,
  Trash2,
  Monitor,
  Tv,
  Speaker,
  Cpu,
  Radar,
  Volume2,
  VolumeX,
  Volume1,
  RefreshCw,
  Pencil,
  Check,
  X
} from 'lucide-react';
import { DeviceRecord } from '../../types/tzz';
import { DeviceVisualModel } from '../DeviceVisualModel';

interface DevicesViewProps {
  profileId: string;
  devices: DeviceRecord[];
  onRefresh: () => void;
}

const TYPE_LABELS: Record<DeviceRecord['type'], string> = {
  pc: 'Computador',
  tv: 'Smart TV',
  audio: 'Coluna Inteligente',
  lighting: 'Iluminação',
  printer3d: 'Impressora 3D',
  domotics: 'Domótica',
  console: 'Consola'
};

interface DiscoveredItem {
  name: string;
  host: string;
  model: string;
  protocol: 'google-cast' | 'hisense-vidaa';
  type: DeviceRecord['type'];
  mac?: string;
}

export const DevicesView: React.FC<DevicesViewProps> = ({ profileId, devices, onRefresh }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState<DeviceRecord['type']>('tv');
  const [protocol, setProtocol] = useState('hisense-vidaa');
  const [endpoint, setEndpoint] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const [scanning, setScanning] = useState(false);
  const [discovered, setDiscovered] = useState<DiscoveredItem[]>([]);
  const [castStates, setCastStates] = useState<
    Record<string, { online: boolean; volume: number; muted: boolean; app?: string }>
  >({});
  const [tvStates, setTvStates] = useState<Record<string, boolean>>({});
  const [tvFeedback, setTvFeedback] = useState<string | null>(null);
  const [needsPin, setNeedsPin] = useState(false);
  const [pinCode, setPinCode] = useState('');

  useEffect(() => {
    if (devices.length === 0) return;
    if (!selectedId || !devices.some((d) => d.id === selectedId)) {
      const preferred =
        devices.find((d) => d.protocol === 'hisense-vidaa') ||
        devices.find((d) => d.protocol === 'google-cast') ||
        devices[0];
      setSelectedId(preferred.id);
    }
  }, [devices, selectedId]);

  const refreshAllStates = async () => {
    for (const dev of devices) {
      if (dev.protocol === 'google-cast') {
        const st = await window.tzz.devices.castStatus(dev.endpoint);
        setCastStates((prev) => ({ ...prev, [dev.id]: st }));
      } else if (dev.protocol === 'hisense-vidaa') {
        const online = await window.tzz.devices.vidaaStatus(dev.endpoint);
        setTvStates((prev) => ({ ...prev, [dev.id]: online }));
      }
    }
  };

  useEffect(() => {
    refreshAllStates();
  }, [devices]);

  // Pesquisa simultânea na rede Wi-Fi por Google Nest Mini + Hisense VIDAA TV
  const handleScanNetwork = async () => {
    setScanning(true);
    try {
      const [castFound, vidaaFound] = await Promise.all([
        window.tzz.devices.discoverCast(),
        window.tzz.devices.discoverVidaa()
      ]);

      const hasLocalPc = devices.some((d) => d.type === 'pc' || d.protocol === 'win32-local');
      const localPcItem: DiscoveredItem[] = hasLocalPc
        ? []
        : [
            {
              name: 'Este Computador (Windows 11)',
              host: 'localhost',
              model: 'Nó Local Win32',
              protocol: 'win32-local' as any,
              type: 'pc' as const
            }
          ];

      const merged: DiscoveredItem[] = [
        ...localPcItem,
        ...castFound.map((c) => ({
          name: c.name,
          host: c.host,
          model: c.model,
          protocol: 'google-cast' as const,
          type: 'audio' as const
        })),
        ...vidaaFound.map((v) => ({
          name: v.name,
          host: v.host,
          model: v.mac ? `VIDAA OS · MAC ${v.mac}` : 'VIDAA OS',
          protocol: 'hisense-vidaa' as const,
          type: 'tv' as const,
          mac: v.mac
        }))
      ];
      setDiscovered(merged);
    } finally {
      setScanning(false);
    }
  };

  const handleAddDiscovered = async (item: DiscoveredItem) => {
    const finalEndpoint =
      item.protocol === 'hisense-vidaa' && item.mac ? `${item.host}|${item.mac}` : item.host;

    const created = await window.tzz.devices.add({
      profileId,
      name: item.name,
      type: item.type,
      protocol: item.protocol,
      endpoint: finalEndpoint
    });
    setDiscovered((prev) => prev.filter((d) => d.host !== item.host));
    setSelectedId(created.id);
    onRefresh();
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !endpoint.trim()) return;

    const created = await window.tzz.devices.add({
      profileId,
      name: name.trim(),
      type,
      protocol,
      endpoint: endpoint.trim()
    });
    setName('');
    setEndpoint('');
    setShowAddModal(false);
    setSelectedId(created.id);
    onRefresh();
  };

  const commitRename = async (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) {
      await window.tzz.devices.rename(id, trimmed);
      onRefresh();
    }
    setEditingId(null);
  };

  const sendTvCmd = async (ep: string, cmd: string) => {
    setTvFeedback(null);
    const res = await window.tzz.devices.vidaaCommand(ep, cmd);
    if (res.needsPin) {
      setNeedsPin(true);
      setTvFeedback(res.error || 'Introduz o PIN mostrado na TV.');
    } else if (!res.ok && res.error) {
      setTvFeedback(res.error);
    } else {
      setNeedsPin(false);
      setTimeout(refreshAllStates, 800);
    }
  };

  const submitPin = async (e: React.FormEvent, ep: string) => {
    e.preventDefault();
    if (!pinCode.trim()) return;
    const res = await window.tzz.devices.vidaaPin(ep, pinCode.trim());
    setPinCode('');
    if (res.ok) {
      setNeedsPin(false);
      setTvFeedback('TV emparelhada. Já a podes controlar.');
      setTimeout(refreshAllStates, 800);
    } else {
      setTvFeedback(res.error || 'O PIN não foi aceite. Tenta outra vez.');
    }
  };

  const importCert = async () => {
    const res = await window.tzz.devices.vidaaImportCert();
    setTvFeedback(res.ok ? 'Certificado guardado. Tenta controlar a TV.' : res.error || 'Não foi possível ler o certificado.');
  };

  const activeDevice = devices.find((d) => d.id === selectedId) || devices[0];
  const activeCastState = activeDevice ? castStates[activeDevice.id] : undefined;
  const activeOnline =
    (activeDevice?.protocol === 'win32-local' || (activeDevice?.type as string) === 'pc') ||
    (activeDevice?.protocol === 'google-cast' && Boolean(activeCastState?.online)) ||
    (activeDevice?.protocol === 'hisense-vidaa' && Boolean(tvStates[activeDevice.id]));

  return (
    <div className="min-h-full flex flex-col items-center justify-between py-2 relative">
      {/* BARRA SUPERIOR */}
      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-white" />
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-secondary">
            Núcleo de Hardware · {devices.length} Dispositivo(s)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleScanNetwork}
            disabled={scanning}
            className="px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-neutral-200 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <Radar className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'A procurar na rede...' : 'Procurar Dispositivos'}</span>
          </button>

          <button
            onClick={() => setShowAddModal((v) => !v)}
            className="px-3.5 py-2 rounded-full bg-surface border border-subtle text-xs text-ink-primary hover:border-white/40 transition-all flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Manual</span>
          </button>
        </div>
      </div>

      {/* RESULTADOS DA PESQUISA */}
      {discovered.length > 0 && (
        <div className="my-3 w-full max-w-xl bg-surface/95 backdrop-blur-xl border border-white/25 rounded-2xl p-4 space-y-2.5 shadow-2xl">
          <p className="text-[10px] font-mono uppercase tracking-widest text-ink-secondary">
            Detetados na Rede Wi-Fi Local
          </p>
          {discovered.map((item) => (
            <div
              key={item.host}
              className="bg-void border border-subtle rounded-xl p-3 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-ink-primary">{item.name}</p>
                <p className="text-[11px] font-mono text-ink-muted">
                  {item.model} · {item.host}
                </p>
              </div>
              <button
                onClick={() => handleAddDiscovered(item)}
                className="px-3.5 py-1.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-neutral-200"
              >
                Adicionar
              </button>
            </div>
          ))}
        </div>
      )}

      {/* FORMULÁRIO MANUAL */}
      {showAddModal && (
        <form
          onSubmit={handleAddManual}
          className="my-3 w-full max-w-3xl bg-surface/95 backdrop-blur-xl border border-white/20 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end shadow-2xl"
        >
          <div>
            <label className="block text-[10px] font-mono text-ink-muted mb-1">NOME</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Hisense Sala"
              className="w-full bg-void border border-subtle rounded-xl px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-white/50"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono text-ink-muted mb-1">CATEGORIA</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as DeviceRecord['type'])}
              className="w-full bg-void border border-subtle rounded-xl px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-white/50"
            >
              {Object.entries(TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-ink-muted mb-1">PROTOCOLO</label>
            <select
              value={protocol}
              onChange={(e) => setProtocol(e.target.value)}
              className="w-full bg-void border border-subtle rounded-xl px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-white/50"
            >
              <option value="win32-local">Windows 11 (PC Local)</option><option value="hisense-vidaa">Hisense VIDAA TV</option>
              <option value="google-cast">Google Cast (Nest)</option>
              <option value="http-rest">HTTP / REST</option>
              <option value="wol">Wake-on-LAN</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-ink-muted mb-1">IP (OU IP|MAC)</label>
            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder="192.168.1.x"
              className="w-full bg-void border border-subtle rounded-xl px-3 py-2 text-xs font-mono text-ink-primary focus:outline-none focus:border-white/50"
            />
          </div>

          <button
            type="submit"
            className="py-2 px-4 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200"
          >
            Guardar
          </button>
        </form>
      )}

      {/* MONÓLITO CENTRAL DO DISPOSITIVO */}
      {activeDevice && (
        <div className="my-auto flex flex-col items-center w-full max-w-md">
          <div className="relative w-full">
            <div
              className={`absolute -inset-1 rounded-[32px] bg-gradient-to-b from-white/15 via-white/5 to-transparent blur-xl transition-opacity duration-700 ${
                activeOnline ? 'opacity-100' : 'opacity-25'
              }`}
            />

            <div className="relative bg-surface/95 backdrop-blur-xl border border-white/10 rounded-[28px] p-6 flex flex-col items-center text-center shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
              <div className="w-full flex items-center justify-between">
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-mono border ${
                    activeOnline
                      ? 'border-white/40 text-white bg-white/5'
                      : 'border-subtle text-ink-muted bg-void'
                  }`}
                >
                  {activeOnline ? 'ONLINE' : 'STANDBY / OFFLINE'}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={refreshAllStates}
                    title="Sincronizar estado"
                    className="p-2 rounded-full text-ink-secondary hover:text-white hover:bg-void transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  {activeDevice.protocol !== 'win32-local' && (
                    <button
                      onClick={async () => {
                        await window.tzz.devices.remove(activeDevice.id);
                        onRefresh();
                      }}
                      title="Remover dispositivo"
                      className="p-2 rounded-full text-ink-muted hover:text-white hover:bg-void transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* RENDER 3D / VETORIAL DO HARDWARE */}
              <div className="my-1">
                <DeviceVisualModel
                  type={activeDevice.type}
                  name={activeDevice.name}
                  online={activeOnline}
                  volume={activeCastState?.volume ?? 50}
                  muted={activeCastState?.muted ?? false}
                />
              </div>

              {/* NOME EDITÁVEL */}
              <div className="w-full space-y-1">
                {editingId === activeDevice.id ? (
                  <div className="flex items-center justify-center gap-1.5 px-4">
                    <input
                      type="text"
                      value={editingName}
                      autoFocus
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(activeDevice.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="bg-void border border-white/50 rounded-xl px-3 py-1.5 text-sm text-center text-ink-primary focus:outline-none"
                    />
                    <button
                      onClick={() => commitRename(activeDevice.id)}
                      className="p-1.5 rounded-full bg-white text-black"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="p-1.5 rounded-full bg-void text-ink-muted"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <h2 className="text-xl font-semibold tracking-tight text-ink-primary">
                      {activeDevice.name}
                    </h2>
                    <button
                      onClick={() => {
                        setEditingId(activeDevice.id);
                        setEditingName(activeDevice.name);
                      }}
                      title="Editar nome"
                      className="p-1.5 rounded-full text-ink-muted hover:text-white hover:bg-void transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <p className="text-xs font-mono text-ink-secondary">
                  {TYPE_LABELS[activeDevice.type]} · {activeDevice.endpoint.split('|')[0]}
                </p>

                {activeCastState?.app && (
                  <p className="text-[11px] font-mono text-white/90 pt-0.5">
                    A reproduzir: {activeCastState.app}
                  </p>
                )}
              </div>

              {/* CONTROLOS GOOGLE NEST MINI */}
              {activeDevice.protocol === 'google-cast' && (
                <div className="mt-5 pt-4 border-t border-subtle/80 w-full flex items-center gap-3 px-2">
                  <button
                    onClick={async () => {
                      const nextMute = !activeCastState?.muted;
                      await window.tzz.devices.castMute(activeDevice.endpoint, nextMute);
                      refreshAllStates();
                    }}
                    className="w-10 h-10 rounded-full bg-void border border-subtle text-ink-primary hover:border-white/40 active:scale-95 transition-all flex items-center justify-center shrink-0"
                  >
                    {activeCastState?.muted ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeCastState?.volume ?? 50}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCastStates((prev) => ({
                        ...prev,
                        [activeDevice.id]: {
                          online: true,
                          muted: prev[activeDevice.id]?.muted ?? false,
                          volume: val,
                          app: prev[activeDevice.id]?.app
                        }
                      }));
                    }}
                    onMouseUp={async (e) => {
                      const val = Number((e.target as HTMLInputElement).value);
                      await window.tzz.devices.castVolume(activeDevice.endpoint, val);
                      refreshAllStates();
                    }}
                    className="flex-1 h-1 bg-void accent-white cursor-pointer"
                  />

                  <span className="text-xs font-mono text-ink-secondary w-10 text-right">
                    {activeCastState?.volume ?? '--'}%
                  </span>
                </div>
              )}

                            {/* COMANDO REMOTO HISENSE VIDAA TV */}
              {activeDevice.protocol === 'hisense-vidaa' && (
                <div className="mt-5 pt-4 border-t border-subtle/80 w-full space-y-3">
                  {needsPin && (
                    <form onSubmit={(e) => submitPin(e, activeDevice.endpoint)} className="flex w-full gap-2 mb-3">
                      <input
                        value={pinCode}
                        onChange={(e) => setPinCode(e.target.value)}
                        inputMode="numeric"
                        maxLength={8}
                        aria-label="PIN mostrado na TV"
                        placeholder="PIN mostrado na TV"
                        className="flex-1 bg-void border border-subtle rounded-xl px-3 py-2 text-xs font-mono text-ink-primary focus:outline-none focus:border-white/50"
                      />
                      <button type="submit" className="px-4 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200">
                        Emparelhar
                      </button>
                    </form>
                  )}
                  <button type="button" onClick={importCert} className="mb-3 text-[11px] text-ink-secondary underline underline-offset-4 hover:text-white">
                    Importar certificado da TV
                  </button>
                  {tvFeedback && (
                    <p className="text-[11px] font-mono text-ink-primary bg-void border border-subtle rounded-xl px-3 py-1.5">
                      {tvFeedback}
                    </p>
                  )}

                  <div className="flex items-center justify-center gap-3">
                    <button
                      onClick={() => sendTvCmd(activeDevice.endpoint, 'vol_down')}
                      className="p-2.5 rounded-full bg-void border border-subtle text-ink-secondary hover:text-white hover:border-white/40 active:scale-95"
                      title="Diminuir Volume"
                    >
                      <Volume1 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => sendTvCmd(activeDevice.endpoint, 'vol_up')}
                      className="p-2.5 rounded-full bg-void border border-subtle text-ink-secondary hover:text-white hover:border-white/40 active:scale-95"
                      title="Aumentar Volume"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

                                          {(activeDevice.protocol === 'win32-local' || (activeDevice.type as string) === 'pc') && (
                <div className="mt-6 pt-4 border-t border-subtle/80 w-full text-[11px] font-mono text-ink-muted">
                  Nó local Windows 11 · Controlo ativo por voz
                </div>
              )}
            </div>
          </div>

          {/* CÁPSULAS FLUTUANTES DE DISPOSITIVOS POR BAIXO */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 w-full">
            {devices.map((dev) => {
              const isSelected = dev.id === activeDevice.id;
              const DevIcon =
                dev.type === 'audio'
                  ? Speaker
                  : dev.type === 'pc'
                  ? Monitor
                  : dev.type === 'tv'
                  ? Tv
                  : Cpu;

              return (
                <button
                  key={dev.id}
                  onClick={() => {
                    setSelectedId(dev.id);
                    setEditingId(null);
                    setTvFeedback(null);
                  }}
                  className={`px-5 py-2.5 rounded-full border text-xs font-medium transition-all duration-300 flex items-center gap-2.5 hover:-translate-y-0.5 active:scale-95 ${
                    isSelected
                      ? 'bg-white text-black border-white shadow-[0_8px_25px_rgba(255,255,255,0.2)]'
                      : 'bg-surface/90 text-ink-secondary border-subtle hover:border-white/40 hover:text-ink-primary'
                  }`}
                >
                  <DevIcon className="w-3.5 h-3.5" />
                  <span>{dev.name}</span>
                  {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-black" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="h-2" />
    </div>
  );
};







