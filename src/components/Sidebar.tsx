import React from 'react';
import {
  LayoutGrid,
  Terminal,
  Cpu,
  Workflow,
  Disc3,
  Blocks,
  Users,
  SlidersHorizontal
} from 'lucide-react';
import { ProfileRecord, SectionId } from '../types/tzz';

interface SidebarProps {
  activeSection: SectionId;
  onSelectSection: (section: SectionId) => void;
  profiles: ProfileRecord[];
  activeProfile: ProfileRecord;
  onSwitchProfile: (id: string) => void;
}

const NAV_ITEMS: Array<{
  id: SectionId;
  label: string;
  icon: React.FC<{ className?: string }>;
  advancedOnly?: boolean;
}> = [
  { id: 'home', label: 'Início', icon: LayoutGrid },
  { id: 'assistant', label: 'Assistente', icon: Terminal },
  { id: 'devices', label: 'Dispositivos', icon: Cpu },
  { id: 'automations', label: 'Automações', icon: Workflow },
  { id: 'music', label: 'Música', icon: Disc3 },
  { id: 'integrations', label: 'Integrações', icon: Blocks, advancedOnly: true },
  { id: 'profiles', label: 'Perfis', icon: Users },
  { id: 'settings', label: 'Definições', icon: SlidersHorizontal }
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  profiles,
  activeProfile,
  onSwitchProfile
}) => {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.advancedOnly || activeProfile.mode === 'advanced'
  );

  return (
    <aside className="w-60 bg-surface border-r border-subtle flex flex-col justify-between p-3 shrink-0">
      <nav className="space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-all ${
                isActive
                  ? 'bg-white text-black font-medium'
                  : 'text-ink-secondary hover:text-ink-primary hover:bg-elevated'
              }`}
            >
              <Icon className="w-4 h-4 stroke-[1.75]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="pt-3 border-t border-subtle">
        <label className="block px-2 mb-1.5 text-[10px] font-mono uppercase tracking-wider text-ink-muted">
          Perfil Ativo ({activeProfile.mode === 'simple' ? 'Simples' : 'Avançado'})
        </label>
        <select
          value={activeProfile.id}
          onChange={(e) => onSwitchProfile(e.target.value)}
          className="w-full bg-elevated border border-subtle rounded-md px-2.5 py-2 text-xs text-ink-primary focus:outline-none focus:border-focus"
        >
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
    </aside>
  );
};