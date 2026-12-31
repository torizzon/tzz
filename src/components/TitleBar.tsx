import React from 'react';
import { Minus, Square, X } from 'lucide-react';

interface TitleBarProps {
  activeProfileName: string;
}

export const TitleBar: React.FC<TitleBarProps> = ({ activeProfileName }) => {
  return (
    <header className="titlebar-drag h-10 bg-void border-b border-subtle flex items-center justify-between px-4 select-none shrink-0">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold tracking-tight text-ink-primary">tzz</span>
        <span className="text-ink-muted text-xs">/</span>
        <span className="text-xs font-mono text-ink-secondary">{activeProfileName}</span>
      </div>

      <div className="titlebar-no-drag flex items-center">
        <button
          onClick={() => window.tzz.window.minimize()}
          aria-label="Minimizar"
          className="h-10 w-11 flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.tzz.window.maximize()}
          aria-label="Maximizar"
          className="h-10 w-11 flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={() => window.tzz.window.close()}
          aria-label="Fechar"
          className="h-10 w-11 flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-elevated transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};