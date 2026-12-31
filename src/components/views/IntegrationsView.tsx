import React from 'react';
import { Blocks } from 'lucide-react';

const ADAPTERS = [
  {
    name: 'Windows 11 Local Bridge',
    protocol: 'Win32 / PowerShell',
    status: 'Ativo (Núcleo)',
    desc: 'Controlo nativo de energia, áudio e processos locais.'
  },
  {
    name: 'Spotify Web API',
    protocol: 'OAuth 2.0 PKCE',
    status: 'Disponível',
    desc: 'Leitura de playback e controlo de dispositivos compatíveis.'
  },
  {
    name: 'Impressoras 3D (Agnóstico)',
    protocol: 'Moonraker / OctoPrint REST',
    status: 'Planeado',
    desc: 'Monitorização de temperaturas, progresso e pausa segura sem corte abrupto de corrente.'
  },
  {
    name: 'Domótica & Iluminação',
    protocol: 'MQTT / Philips Hue Local / Home Assistant',
    status: 'Planeado',
    desc: 'Comunicação na rede local sem dependência obrigatória de nuvem externa.'
  }
];

export const IntegrationsView: React.FC = () => {
  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Integrações Modulares</h1>
        <p className="text-xs text-ink-secondary mt-1">
          Adaptadores independentes carregados pelo processo principal.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ADAPTERS.map((item) => (
          <div key={item.name} className="bg-surface border border-subtle rounded-lg p-5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Blocks className="w-4 h-4 text-ink-secondary" />
                <h3 className="text-sm font-medium">{item.name}</h3>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-void border border-subtle rounded text-ink-secondary">
                {item.status}
              </span>
            </div>
            <p className="text-xs font-mono text-ink-muted">{item.protocol}</p>
            <p className="text-xs text-ink-secondary leading-relaxed pt-1">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};