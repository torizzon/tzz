import React, { useEffect, useState } from 'react';

interface LoadingScreenProps {
  onComplete: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [stepText, setStepText] = useState('A iniciar processo principal...');
  const [progress, setProgress] = useState(5);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const unsubscribe = window.tzz.boot.onProgress((payload) => {
      setStepText(payload.step);
      setProgress(payload.progress);

      if (payload.ready) {
        setTimeout(() => {
          setFadingOut(true);
          setTimeout(onComplete, 420);
        }, 320);
      }
    });

    window.tzz.boot.runSequence();

    return () => {
      unsubscribe();
    };
  }, [onComplete]);

  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-void transition-all duration-500 ${
        fadingOut ? 'opacity-0 scale-[1.01] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '48px 48px'
        }}
      />

      <div className="relative flex items-center justify-center w-36 h-36">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#1A1A1A"
            strokeWidth="1.5"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#F5F5F5"
            strokeWidth="1.5"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-300 ease-out"
          />
        </svg>

        <div className="absolute flex flex-col items-center">
          <span className="text-2xl font-semibold tracking-[-0.04em] text-ink-primary">tzz</span>
          <span className="mt-1 text-[10px] font-mono tracking-widest text-ink-muted uppercase">
            CORE
          </span>
        </div>
      </div>

      <div className="mt-10 flex flex-col items-center gap-2 max-w-md px-6 text-center">
        <p className="text-xs font-mono text-ink-secondary tracking-tight">{stepText}</p>
        <div className="w-48 h-[1px] bg-subtle overflow-hidden mt-1">
          <div
            className="h-full bg-white transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};