import React, { useState } from 'react';
import { Send, Mic, AlertCircle } from 'lucide-react';

interface Message {
  id: string;
  sender: 'user' | 'tzz';
  text: string;
  meta?: string;
}

export const AssistantView: React.FC = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init',
      sender: 'tzz',
      text: 'Assistente em modo determinístico local. Escreve um comando ou o nome de uma rotina configurada.',
      meta: 'OFFLINE PARSER'
    }
  ]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const userMsg: Message = { id: crypto.randomUUID(), sender: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    const result = await window.tzz.system.executeLocalIntent(trimmed);
    const botMsg: Message = {
      id: crypto.randomUUID(),
      sender: 'tzz',
      text: result.reply,
      meta: result.mode.toUpperCase()
    };
    setMessages((prev) => [...prev, botMsg]);
  };

  return (
    <div className="flex flex-col h-full max-w-4xl">
      <div className="flex items-center justify-between pb-4 border-b border-subtle">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Assistente Inteligente</h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            Interpretação local imediata sem dependências externas obrigatórias.
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-surface border border-subtle text-xs font-mono text-ink-secondary">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>IA Cloud: Não Configurada</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-6 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col max-w-xl ${
              m.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
            }`}
          >
            <div
              className={`px-4 py-3 rounded-lg text-sm leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-white text-black font-medium'
                  : 'bg-surface border border-subtle text-ink-primary'
              }`}
            >
              {m.text}
            </div>
            {m.meta && (
              <span className="mt-1 text-[10px] font-mono text-ink-muted">{m.meta}</span>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSend} className="pt-4 border-t border-subtle flex items-center gap-2">
        <button
          type="button"
          disabled
          title="Comandos por voz: em desenvolvimento"
          className="p-3 rounded-lg bg-surface border border-subtle text-ink-muted cursor-not-allowed"
        >
          <Mic className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='Ex: "Estado do sistema" ou frase de ativação de uma rotina...'
          className="flex-1 bg-surface border border-subtle rounded-lg px-4 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-focus"
        />
        <button
          type="submit"
          className="px-4 py-2.5 rounded-lg bg-white text-black text-sm font-medium hover:bg-neutral-200 transition-colors flex items-center gap-2"
        >
          <span>Enviar</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};