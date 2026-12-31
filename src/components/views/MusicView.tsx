import React, { useCallback, useEffect, useState } from 'react';
import {
  Disc3,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Speaker,
  Laptop,
  Smartphone,
  LogOut,
  ExternalLink,
  RefreshCw,
  ListMusic
} from 'lucide-react';
import { SpotifyPlaybackState } from '../../types/tzz';

function formatDuration(ms?: number): string {
  if (!ms || ms < 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const MusicView: React.FC = () => {
  const [clientId, setClientId] = useState('');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [state, setState] = useState<SpotifyPlaybackState | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    const cfg = await window.tzz.spotify.getConfig();
    if (cfg.clientId && !clientId) setClientId(cfg.clientId);
    setConnected(cfg.connected);

    if (cfg.connected) {
      const playback = await window.tzz.spotify.getState();
      setState(playback);
    } else {
      setState(null);
    }
  }, [clientId]);

  useEffect(() => {
    loadState();
    const interval = setInterval(() => {
      if (connected) loadState();
    }, 3500);
    return () => clearInterval(interval);
  }, [connected, loadState]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId.trim()) return;
    setConnecting(true);
    setFeedback(null);
    try {
      await window.tzz.spotify.connect(clientId.trim());
      await loadState();
    } catch (err) {
      setFeedback((err as Error).message);
    } finally {
      setConnecting(false);
    }
  };

  const handleControl = async (action: 'play' | 'pause' | 'next' | 'previous') => {
    setFeedback(null);
    const res = await window.tzz.spotify.control(action);
    if (!res.ok && res.error) {
      setFeedback(res.error);
    } else {
      setTimeout(loadState, 350);
    }
  };

  const handlePlayQueueTrack = async (uri: string) => {
    setFeedback(null);
    const res = await window.tzz.spotify.playUri(uri);
    if (!res.ok && res.error) {
      setFeedback(res.error);
    } else {
      setTimeout(loadState, 450);
    }
  };

  if (!connected) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center py-8 px-4">
        <form
          onSubmit={handleConnect}
          className="w-full max-w-md bg-surface/90 backdrop-blur-md border border-subtle rounded-3xl p-8 space-y-6 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        >
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-void border border-subtle flex items-center justify-center shadow-inner">
              <Disc3 className="w-8 h-8 text-ink-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Ligar Spotify</h2>
              <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                No <span className="text-ink-primary font-mono">Spotify Developer Dashboard</span>,
                adiciona o Redirect URI{' '}
                <code className="px-1.5 py-0.5 bg-void border border-subtle rounded text-ink-primary">
                  http://127.0.0.1:8888/callback
                </code>{' '}
                e cola o teu <strong>Client ID</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[10px] font-mono uppercase tracking-widest text-ink-muted">
              Spotify Client ID
            </label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="Cola aqui o Client ID..."
              className="w-full bg-void border border-subtle rounded-xl px-4 py-3 text-xs font-mono text-ink-primary focus:outline-none focus:border-white/50 transition-colors"
            />
          </div>

          {feedback && (
            <p className="text-xs font-mono text-ink-primary bg-void border border-subtle p-3 rounded-xl">
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={connecting || !clientId.trim()}
            className="w-full py-3 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <span>{connecting ? 'A aguardar autorização...' : 'Autenticar com Spotify'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    );
  }

  const progressPercent =
    state?.durationMs && state?.progressMs
      ? Math.min(100, Math.round((state.progressMs / state.durationMs) * 100))
      : 0;

  return (
    <div className="min-h-full flex flex-col items-center justify-between py-2 relative">
      {/* Barra superior discreta */}
      <div className="w-full max-w-5xl flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          <span className="text-[11px] font-mono uppercase tracking-widest text-ink-secondary">
            Spotify Connect Ativo
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadState}
            title="Sincronizar"
            className="p-2 rounded-full bg-surface border border-subtle text-ink-secondary hover:text-ink-primary hover:border-focus transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={async () => {
              await window.tzz.spotify.disconnect();
              setConnected(false);
              setState(null);
            }}
            className="px-3 py-1.5 rounded-full bg-surface border border-subtle text-[11px] font-mono text-ink-secondary hover:text-ink-primary hover:border-focus transition-all flex items-center gap-1.5"
          >
            <LogOut className="w-3 h-3" />
            <span>Desligar</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="my-2 px-4 py-2 rounded-full bg-surface border border-white/20 text-xs font-mono text-ink-primary">
          {feedback}
        </div>
      )}

      {/* ÁREA CENTRAL: MONÓLITO DO LEITOR + FILA DE REPRODUÇÃO AO LADO */}
      <div className="my-auto flex flex-col items-center w-full max-w-5xl">
        <div className="flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-6 w-full">
          {/* CARTÃO PRINCIPAL DO LEITOR */}
          <div className="relative w-full max-w-md shrink-0">
            <div
              className={`absolute -inset-1 rounded-[32px] bg-gradient-to-b from-white/15 via-white/5 to-transparent blur-xl transition-opacity duration-700 ${
                state?.isPlaying ? 'opacity-100' : 'opacity-30'
              }`}
            />

            <div className="relative h-full bg-surface/95 backdrop-blur-xl border border-white/10 rounded-[28px] p-6 flex flex-col items-center text-center shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
              <div className="relative w-52 h-52 rounded-2xl bg-void border border-subtle overflow-hidden flex items-center justify-center shadow-2xl">
                {state?.albumArt ? (
                  <img
                    src={state.albumArt}
                    alt="Capa do Álbum"
                    className={`w-full h-full object-cover transition-transform duration-700 ${
                      state?.isPlaying ? 'scale-105' : 'scale-100 grayscale-[35%]'
                    }`}
                  />
                ) : (
                  <Disc3 className="w-14 h-14 text-ink-muted" />
                )}

                <div className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 flex items-end gap-[3px] h-6">
                  <span
                    className={`w-[2px] bg-white rounded-full transition-all ${
                      state?.isPlaying ? 'h-3 animate-pulse' : 'h-1'
                    }`}
                  />
                  <span
                    className={`w-[2px] bg-white rounded-full transition-all ${
                      state?.isPlaying ? 'h-4 animate-bounce' : 'h-1.5'
                    }`}
                  />
                  <span
                    className={`w-[2px] bg-white rounded-full transition-all ${
                      state?.isPlaying ? 'h-2.5 animate-pulse' : 'h-1'
                    }`}
                  />
                </div>
              </div>

              <div className="mt-5 w-full space-y-1">
                <h2 className="text-lg font-semibold tracking-tight text-ink-primary truncate px-2">
                  {state?.trackName || 'Nenhuma faixa a tocar'}
                </h2>
                <p className="text-xs text-ink-secondary truncate px-4">
                  {state?.artistName || 'Inicia música no Spotify ou escolhe um dispositivo'}
                </p>
                {state?.albumName && (
                  <p className="text-[10px] font-mono uppercase tracking-wider text-ink-muted truncate px-6">
                    {state.albumName}
                  </p>
                )}
              </div>

              <div className="mt-4 w-full space-y-1.5">
                <div className="w-full h-1 bg-void rounded-full overflow-hidden border border-subtle/60">
                  <div
                    className="h-full bg-white rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-ink-muted">
                  <span>{formatDuration(state?.progressMs)}</span>
                  <span>{formatDuration(state?.durationMs)}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-5">
                <button
                  onClick={() => handleControl('previous')}
                  className="w-11 h-11 rounded-full bg-void border border-subtle text-ink-secondary hover:text-white hover:border-white/40 hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
                  title="Anterior"
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  onClick={() => handleControl(state?.isPlaying ? 'pause' : 'play')}
                  className="w-14 h-14 rounded-full bg-white text-black shadow-[0_0_25px_rgba(255,255,255,0.25)] hover:shadow-[0_0_35px_rgba(255,255,255,0.45)] hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
                  title={state?.isPlaying ? 'Pausar' : 'Reproduzir'}
                >
                  {state?.isPlaying ? (
                    <Pause className="w-5 h-5 fill-black" />
                  ) : (
                    <Play className="w-5 h-5 fill-black ml-0.5" />
                  )}
                </button>

                <button
                  onClick={() => handleControl('next')}
                  className="w-11 h-11 rounded-full bg-void border border-subtle text-ink-secondary hover:text-white hover:border-white/40 hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
                  title="Seguinte"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              {typeof state?.volumePercent === 'number' && (
                <div className="mt-4 pt-4 border-t border-subtle/80 w-full flex items-center gap-3 px-2">
                  <Volume2 className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    defaultValue={state.volumePercent}
                    onMouseUp={async (e) => {
                      const val = Number((e.target as HTMLInputElement).value);
                      await window.tzz.spotify.setVolume(val);
                      setTimeout(loadState, 300);
                    }}
                    className="flex-1 h-1 bg-void accent-white cursor-pointer"
                  />
                  <span className="text-[10px] font-mono text-ink-secondary w-8 text-right">
                    {state.volumePercent}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* PAINEL LATERAL DA FILA DE REPRODUÇÃO (A SEGUIR) */}
          <div className="w-full max-w-md lg:w-80 bg-surface/90 backdrop-blur-xl border border-white/10 rounded-[28px] p-5 flex flex-col shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between pb-3 border-b border-subtle/80">
              <div className="flex items-center gap-2">
                <ListMusic className="w-4 h-4 text-ink-primary" />
                <span className="text-xs font-mono uppercase tracking-wider text-ink-primary">
                  A Seguir na Fila
                </span>
              </div>
              <span className="text-[10px] font-mono text-ink-muted">
                {state?.queue?.length || 0} faixa(s)
              </span>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto max-h-[390px] space-y-2 pr-1">
              {state?.queue && state.queue.length > 0 ? (
                state.queue.map((track, idx) => (
                  <button
                    key={`${track.uri}-${idx}`}
                    onClick={() => handlePlayQueueTrack(track.uri)}
                    title="Tocar esta música agora"
                    className="w-full group p-2.5 rounded-2xl bg-void/80 border border-subtle/70 hover:border-white/40 hover:bg-elevated/80 transition-all flex items-center gap-3 text-left"
                  >
                    <div className="relative w-10 h-10 rounded-xl bg-surface border border-subtle overflow-hidden shrink-0 flex items-center justify-center">
                      {track.albumArt ? (
                        <img
                          src={track.albumArt}
                          alt={track.name}
                          className="w-full h-full object-cover group-hover:opacity-40 transition-opacity"
                        />
                      ) : (
                        <Disc3 className="w-4 h-4 text-ink-muted" />
                      )}
                      <Play className="w-4 h-4 text-white fill-white absolute opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-ink-primary truncate group-hover:text-white">
                        {track.name}
                      </p>
                      <p className="text-[11px] text-ink-secondary truncate">{track.artist}</p>
                    </div>

                    <span className="text-[10px] font-mono text-ink-muted shrink-0">
                      {formatDuration(track.durationMs)}
                    </span>
                  </button>
                ))
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-center px-4">
                  <p className="text-xs text-ink-muted leading-relaxed">
                    A fila do Spotify está vazia ou não há nenhuma playlist ativa neste momento.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CÁPSULAS FLUTUANTES DE DISPOSITIVOS POR BAIXO */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 w-full">
          {state?.devices && state.devices.length > 0 ? (
            state.devices.map((dev) => {
              const DeviceIcon =
                dev.type.toLowerCase() === 'computer'
                  ? Laptop
                  : dev.type.toLowerCase() === 'smartphone'
                  ? Smartphone
                  : Speaker;

              return (
                <button
                  key={dev.id}
                  onClick={async () => {
                    await window.tzz.spotify.transfer(dev.id);
                    setTimeout(loadState, 600);
                  }}
                  className={`group px-5 py-2.5 rounded-full border text-xs font-medium transition-all duration-300 flex items-center gap-2.5 hover:-translate-y-0.5 active:scale-95 ${
                    dev.is_active
                      ? 'bg-white text-black border-white shadow-[0_8px_25px_rgba(255,255,255,0.2)]'
                      : 'bg-surface/90 text-ink-secondary border-subtle hover:border-white/40 hover:text-ink-primary'
                  }`}
                >
                  <DeviceIcon className="w-3.5 h-3.5" />
                  <span>{dev.name}</span>
                  {dev.is_active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-black animate-ping" />
                  )}
                </button>
              );
            })
          ) : (
            <div className="px-5 py-2.5 rounded-full bg-surface border border-subtle text-[11px] font-mono text-ink-muted">
              Nenhum dispositivo ativo — abre o Spotify ou diz "Ok Google, toca Spotify"
            </div>
          )}
        </div>
      </div>

      <div className="h-2" />
    </div>
  );
};