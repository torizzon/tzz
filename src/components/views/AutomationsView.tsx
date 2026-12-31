import React, { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { AutomationRecord, DeviceRecord } from '../../types/tzz';

interface AutomationsViewProps {
  profileId: string;
  devices: DeviceRecord[];
  automations: AutomationRecord[];
  onRefresh: () => void;
}

export const AutomationsView: React.FC<AutomationsViewProps> = ({
  profileId,
  devices,
  automations,
  onRefresh
}) => {
  const [name, setName] = useState('');
  const [triggerInput, setTriggerInput] = useState('');
  const [triggers, setTriggers] = useState<string[]>([]);
  const [actions, setActions] = useState<Array<{ deviceId: string; command: string }>>([]);

  const addTrigger = () => {
    const val = triggerInput.trim();
    if (!val || triggers.includes(val)) return;
    setTriggers([...triggers, val]);
    setTriggerInput('');
  };

  const addActionRow = () => {
    if (devices.length === 0) return;
    setActions([...actions, { deviceId: devices[0].id, command: 'turn_on' }]);
  };

  const moveAction = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= actions.length) return;
    const copy = [...actions];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    setActions(copy);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || triggers.length === 0 || actions.length === 0) return;

    await window.tzz.automations.save({
      profileId,
      name: name.trim(),
      triggers,
      actions
    });

    setName('');
    setTriggers([]);
    setActions([]);
    onRefresh();
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Automações Personalizadas</h1>
        <p className="text-xs text-ink-secondary mt-1">
          Cria rotinas sem código associando várias frases de ativação a sequências ordenadas de ações.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-surface border border-subtle rounded-lg p-6 space-y-5">
        <div>
          <label className="block text-[11px] font-mono text-ink-secondary mb-1.5">NOME DA ROTINA</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Modo Cinema"
            className="w-full max-w-md bg-void border border-subtle rounded px-3 py-2 text-sm text-ink-primary focus:outline-none focus:border-focus"
          />
        </div>

        <div>
          <label className="block text-[11px] font-mono text-ink-secondary mb-1.5">
            FRASES DE ATIVAÇÃO (PODES ADICIONAR VÁRIAS)
          </label>
          <div className="flex gap-2 max-w-md">
            <input
              type="text"
              value={triggerInput}
              onChange={(e) => setTriggerInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTrigger())}
              placeholder='Ex: "Ativa o modo cinema"'
              className="flex-1 bg-void border border-subtle rounded px-3 py-2 text-xs text-ink-primary focus:outline-none focus:border-focus"
            />
            <button
              type="button"
              onClick={addTrigger}
              className="px-3 py-2 bg-elevated border border-subtle rounded text-xs hover:border-focus"
            >
              Adicionar Frase
            </button>
          </div>
          {triggers.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {triggers.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-void border border-subtle text-xs font-mono"
                >
                  "{t}"
                  <button
                    type="button"
                    onClick={() => setTriggers(triggers.filter((item) => item !== t))}
                    className="text-ink-muted hover:text-ink-primary"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[11px] font-mono text-ink-secondary">SEQUÊNCIA DE EXECUÇÃO</label>
            <button
              type="button"
              onClick={addActionRow}
              className="inline-flex items-center gap-1 text-xs text-ink-primary hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar Passo
            </button>
          </div>

          <div className="space-y-2">
            {actions.map((act, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 bg-void border border-subtle p-2.5 rounded"
              >
                <span className="text-xs font-mono text-ink-muted w-6">{idx + 1}.</span>
                <select
                  value={act.deviceId}
                  onChange={(e) => {
                    const copy = [...actions];
                    copy[idx].deviceId = e.target.value;
                    setActions(copy);
                  }}
                  className="flex-1 bg-surface border border-subtle rounded px-2.5 py-1.5 text-xs text-ink-primary"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <select
                  value={act.command}
                  onChange={(e) => {
                    const copy = [...actions];
                    copy[idx].command = e.target.value;
                    setActions(copy);
                  }}
                  className="w-48 bg-surface border border-subtle rounded px-2.5 py-1.5 text-xs text-ink-primary"
                >
                  <option value="turn_on">Ligar</option>
                  <option value="turn_off">Desligar</option>
                  <option value="dim_20">Reduzir intensidade (20%)</option>
                  <option value="mute">Silenciar Áudio</option>
                </select>

                <button
                  type="button"
                  onClick={() => moveAction(idx, -1)}
                  className="p-1.5 text-ink-secondary hover:text-ink-primary"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveAction(idx, 1)}
                  className="p-1.5 text-ink-secondary hover:text-ink-primary"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActions(actions.filter((_, i) => i !== idx))}
                  className="p-1.5 text-ink-muted hover:text-ink-primary"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={!name.trim() || triggers.length === 0 || actions.length === 0}
          className="px-5 py-2.5 rounded bg-white text-black text-xs font-medium disabled:opacity-30 hover:bg-neutral-200 transition-colors"
        >
          Guardar Rotina
        </button>
      </form>

      <div className="space-y-3">
        {automations.map((auto) => {
          const parsedTriggers: string[] = JSON.parse(auto.triggers_json);
          const parsedActions: Array<{ deviceId: string; command: string }> = JSON.parse(auto.actions_json);
          return (
            <div
              key={auto.id}
              className="bg-surface border border-subtle rounded-lg p-4 flex items-center justify-between"
            >
              <div>
                <h3 className="text-sm font-medium text-ink-primary">{auto.name}</h3>
                <p className="text-xs font-mono text-ink-secondary mt-1">
                  Frases: {parsedTriggers.map((t) => `"${t}"`).join(', ')} · {parsedActions.length} passo(s)
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={async () => {
                    await window.tzz.automations.toggle(auto.id, auto.enabled === 0);
                    onRefresh();
                  }}
                  className={`px-3 py-1 rounded text-xs font-mono border ${
                    auto.enabled === 1
                      ? 'bg-white text-black border-white'
                      : 'bg-void text-ink-muted border-subtle'
                  }`}
                >
                  {auto.enabled === 1 ? 'ATIVA' : 'PAUSADA'}
                </button>
                <button
                  onClick={async () => {
                    await window.tzz.automations.delete(auto.id);
                    onRefresh();
                  }}
                  className="p-1.5 text-ink-muted hover:text-ink-primary"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};