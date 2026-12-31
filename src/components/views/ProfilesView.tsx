import React, { useState } from 'react';
import { UserPlus, Trash2, Check } from 'lucide-react';
import { ProfileRecord } from '../../types/tzz';

interface ProfilesViewProps {
  profiles: ProfileRecord[];
  activeProfile: ProfileRecord;
  onRefresh: () => void;
}

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  profiles,
  activeProfile,
  onRefresh
}) => {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'simple' | 'advanced'>('simple');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await window.tzz.profiles.create(name.trim(), mode);
    setName('');
    onRefresh();
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Perfis de Utilizador</h1>
        <p className="text-xs text-ink-secondary mt-1">
          Cada perfil isola os seus dispositivos, rotinas e complexidade da interface.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-surface border border-subtle rounded-lg p-5 flex flex-wrap gap-3 items-end"
      >
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[11px] font-mono text-ink-secondary mb-1.5">NOME DO PERFIL</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Sala / Convidado"
            className="w-full bg-void border border-subtle rounded px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-focus"
          />
        </div>

        <div>
          <label className="block text-[11px] font-mono text-ink-secondary mb-1.5">MODO DE INTERFACE</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'simple' | 'advanced')}
            className="bg-void border border-subtle rounded px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-focus"
          >
            <option value="simple">Simples (Essencial)</option>
            <option value="advanced">Avançado (Completo)</option>
          </select>
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded bg-white text-black text-xs font-medium hover:bg-neutral-200 transition-colors inline-flex items-center gap-1.5"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Criar Perfil</span>
        </button>
      </form>

      <div className="space-y-3">
        {profiles.map((p) => {
          const isCurrent = p.id === activeProfile.id;
          return (
            <div
              key={p.id}
              className="bg-surface border border-subtle rounded-lg p-4 flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{p.name}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-void border border-subtle text-ink-secondary uppercase">
                    {p.mode === 'simple' ? 'Simples' : 'Avançado'}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-ink-muted mt-1">ID: {p.id}</p>
              </div>

              <div className="flex items-center gap-2">
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-white text-black text-xs font-medium">
                    <Check className="w-3.5 h-3.5" /> Ativo
                  </span>
                ) : (
                  <>
                    <button
                      onClick={async () => {
                        await window.tzz.profiles.setActive(p.id);
                        onRefresh();
                      }}
                      className="px-3 py-1.5 rounded bg-void border border-subtle text-xs hover:border-focus"
                    >
                      Ativar
                    </button>
                    <button
                      onClick={async () => {
                        await window.tzz.profiles.delete(p.id);
                        onRefresh();
                      }}
                      className="p-2 text-ink-muted hover:text-ink-primary"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};