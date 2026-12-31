import React from 'react';
import { ArrowUpRight, ShieldCheck, Cpu, Workflow, Sparkles } from 'lucide-react';
import { AutomationRecord, DeviceRecord, ProfileRecord, SectionId, SystemStatus } from '../../types/tzz';

interface HomeViewProps {
  profile: ProfileRecord;
  devices: DeviceRecord[];
  automations: AutomationRecord[];
  systemStatus: SystemStatus | null;
  onNavigate: (section: SectionId) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  devices,
  automations,
  systemStatus,
  onNavigate
}) => {
  const activeAutomations = automations.filter((a) => a.enabled === 1);

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <p className="text-xs font-mono uppercase tracking-widest text-ink-muted">Centro de Controlo</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink-primary">
          Bem-vindo, {profile.name}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Núcleo local operacional em Windows 11. Todos os dados são persistidos localmente com isolamento por perfil.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface border border-subtle rounded-lg p-5">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-mono uppercase">Dispositivos Registados</span>
            <Cpu className="w-4 h-4" />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono">{devices.length}</p>
          <button
            onClick={() => onNavigate('devices')}
            className="mt-4 inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink-primary transition-colors"
          >
            Gerir equipamentos <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-surface border border-subtle rounded-lg p-5">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-mono uppercase">Rotinas Ativas</span>
            <Workflow className="w-4 h-4" />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono">{activeAutomations.length}</p>
          <button
            onClick={() => onNavigate('automations')}
            className="mt-4 inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-ink-primary transition-colors"
          >
            Editor de rotinas <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="bg-surface border border-subtle rounded-lg p-5">
          <div className="flex items-center justify-between text-ink-secondary">
            <span className="text-xs font-mono uppercase">Fornecedor IA</span>
            <Sparkles className="w-4 h-4" />
          </div>
          <p className="mt-3 text-lg font-medium text-ink-primary">
            {systemStatus?.aiProviderConfigured ? 'Ligado' : 'Modo Local Offline'}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {systemStatus?.aiProviderConfigured
              ? 'Interpretação semântica ativa.'
              : 'Nenhuma API externa configurada.'}
          </p>
        </div>
      </div>

      <div className="bg-surface border border-subtle rounded-lg p-5">
        <div className="flex items-center gap-2 text-sm font-medium text-ink-primary">
          <ShieldCheck className="w-4 h-4" />
          <span>Integridade do Sistema</span>
        </div>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-3 bg-void border border-subtle rounded">
            <span className="text-ink-muted block">ENCRIPTAÇÃO DPAPI</span>
            <span className="text-ink-primary mt-1 block">
              {systemStatus?.dpapiReady ? 'DISPONÍVEL (WINDOWS)' : 'INDISPONÍVEL'}
            </span>
          </div>
          <div className="p-3 bg-void border border-subtle rounded">
            <span className="text-ink-muted block">ANFITRIÃO</span>
            <span className="text-ink-primary mt-1 block">{systemStatus?.hostname ?? 'LOCALHOST'}</span>
          </div>
          <div className="p-3 bg-void border border-subtle rounded">
            <span className="text-ink-muted block">MOTOR DE VOZ</span>
            <span className="text-ink-primary mt-1 block">EM DESENVOLVIMENTO</span>
          </div>
        </div>
      </div>
    </div>
  );
};