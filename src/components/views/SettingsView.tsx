import React, { useEffect, useState } from 'react';
import { Shield, TerminalSquare } from 'lucide-react';
import { AuditLogRecord } from '../../types/tzz';

export const SettingsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);

  useEffect(() => {
    window.tzz.system.getLogs().then(setLogs);
  }, []);

  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Definições & Segurança</h1>
        <p className="text-xs text-ink-secondary mt-1">
          Configuração de fornecedores de IA e registo local de auditoria.
        </p>
      </div>

      <div className="bg-surface border border-subtle rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Shield className="w-4 h-4" />
          <span>Fornecedor de Inteligência Artificial (Arquitetura Modular)</span>
        </div>
        <p className="text-xs text-ink-secondary leading-relaxed">
          O núcleo suporta troca de fornecedor (Local Ollama, OpenAI, Anthropic ou Google Gemini) sem
          alterar a aplicação. As chaves serão encriptadas via Windows DPAPI quando essa opção existir.
        </p>
        <div className="pt-1">
          <select
            disabled
            className="bg-void border border-subtle rounded px-3 py-2 text-xs font-mono text-ink-muted"
          >
            <option>Nenhum (Apenas Parser Determinístico Offline)</option>
          </select>
        </div>
      </div>

      <div className="bg-surface border border-subtle rounded-lg p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <TerminalSquare className="w-4 h-4" />
          <span>Registos de Auditoria (SQLite)</span>
        </div>
        <div className="bg-void border border-subtle rounded p-3 max-h-72 overflow-y-auto font-mono text-xs space-y-1.5">
          {logs.map((log) => (
            <div key={log.id} className="flex items-start gap-3 text-ink-secondary">
              <span className="text-ink-muted shrink-0">
                {new Date(log.timestamp).toLocaleTimeString('pt-PT')}
              </span>
              <span className="text-ink-primary shrink-0">[{log.module}]</span>
              <span>{log.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};