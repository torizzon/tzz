import React from 'react';
import { DeviceRecord } from '../types/tzz';

interface DeviceVisualModelProps {
  type: DeviceRecord['type'];
  name: string;
  online: boolean;
  volume?: number;
  muted?: boolean;
}

export const DeviceVisualModel: React.FC<DeviceVisualModelProps> = ({
  type,
  name,
  online,
  volume = 50,
  muted = false
}) => {
  const isNestMini =
    type === 'audio' ||
    name.toLowerCase().includes('nest') ||
    name.toLowerCase().includes('google') ||
    name.toLowerCase().includes('mini');

  // Render 3D/Isométrico detalhado da Google Nest Mini com textura de malha acústica e 4 LEDs funcionais
  if (isNestMini) {
    const activeLeds = muted ? 0 : Math.ceil((volume / 100) * 4);

    return (
      <div className="relative w-56 h-56 flex items-center justify-center select-none">
        {/* Sombra projetada no plano */}
        <div className="absolute bottom-5 w-44 h-10 rounded-full bg-black/90 blur-xl" />

        <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-[0_20px_35px_rgba(0,0,0,0.95)]">
          <defs>
            {/* Gradiente da cúpula superior em tecido acústico */}
            <radialGradient id="nestFabric" cx="42%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#464646" />
              <stop offset="55%" stopColor="#242424" />
              <stop offset="100%" stopColor="#101010" />
            </radialGradient>

            {/* Textura micro-perfurada da malha da Google Nest Mini */}
            <pattern id="fabricMesh" width="4" height="4" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="0.65" fill="#ffffff" fillOpacity="0.06" />
              <circle cx="3.5" cy="3.5" r="0.65" fill="#000000" fillOpacity="0.35" />
            </pattern>

            {/* Base inferior emborrachada */}
            <linearGradient id="nestBase" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#090909" />
              <stop offset="50%" stopColor="#1c1c1c" />
              <stop offset="100%" stopColor="#080808" />
            </linearGradient>

            {/* Brilho dos 4 LEDs superiores */}
            <filter id="ledGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Base inferior inclinada (perspetiva 3D) */}
          <ellipse cx="120" cy="158" rx="86" ry="34" fill="url(#nestBase)" stroke="#2a2a2a" strokeWidth="1" />

          {/* Corpo principal arredondado (puck) */}
          <path
            d="M 34 142 C 34 94, 72 74, 120 74 C 168 74, 206 94, 206 142 C 206 164, 168 176, 120 176 C 72 176, 34 164, 34 142 Z"
            fill="url(#nestFabric)"
            stroke="#3a3a3a"
            strokeWidth="1.2"
          />

          {/* Sobreposição da textura de tecido */}
          <path
            d="M 34 142 C 34 94, 72 74, 120 74 C 168 74, 206 94, 206 142 C 206 164, 168 176, 120 176 C 72 176, 34 164, 34 142 Z"
            fill="url(#fabricMesh)"
          />

          {/* Reflexo de luz zenital suave */}
          <ellipse cx="120" cy="106" rx="58" ry="22" fill="#ffffff" fillOpacity="0.04" />

          {/* Os 4 LEDs característicos da Google Nest Mini no topo */}
          {[
            { cx: 102, cy: 112, idx: 1 },
            { cx: 114, cy: 110, idx: 2 },
            { cx: 126, cy: 110, idx: 3 },
            { cx: 138, cy: 112, idx: 4 }
          ].map((led) => {
            const isLit = online && !muted && led.idx <= activeLeds;
            return (
              <circle
                key={led.idx}
                cx={led.cx}
                cy={led.cy}
                r="2.4"
                fill={isLit ? '#ffffff' : '#2d2d2d'}
                filter={isLit ? 'url(#ledGlow)' : undefined}
              />
            );
          })}

          {/* Cabo de alimentação discreto atrás */}
          <path
            d="M 192 162 Q 214 166 226 178"
            fill="none"
            stroke="#1f1f1f"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  // Render 3D/Isométrico da Torre PC Windows 11
  if (type === 'pc') {
    return (
      <div className="relative w-56 h-56 flex items-center justify-center select-none">
        <div className="absolute bottom-4 w-40 h-8 rounded-full bg-black/90 blur-xl" />
        <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-[0_20px_35px_rgba(0,0,0,0.95)]">
          <defs>
            <linearGradient id="pcCase" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#262626" />
              <stop offset="100%" stopColor="#0d0d0d" />
            </linearGradient>
            <linearGradient id="pcGlass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.6" />
            </linearGradient>
          </defs>

          {/* Chassis principal */}
          <rect x="68" y="34" width="104" height="168" rx="12" fill="url(#pcCase)" stroke="#383838" strokeWidth="1.5" />
          {/* Painel de vidro lateral */}
          <rect x="78" y="46" width="84" height="144" rx="8" fill="url(#pcGlass)" stroke="#2a2a2a" strokeWidth="1" />

          {/* Ventoinhas internas minimalistas */}
          {[76, 118, 160].map((cy, i) => (
            <g key={i}>
              <circle cx="136" cy={cy} r="15" fill="none" stroke={online ? '#ffffff' : '#333333'} strokeOpacity="0.35" strokeWidth="1.5" />
              <circle cx="136" cy={cy} r="4" fill={online ? '#ffffff' : '#333333'} fillOpacity="0.5" />
            </g>
          ))}

          {/* Bloco GPU / CPU */}
          <rect x="86" y="108" width="34" height="10" rx="2" fill="#2e2e2e" stroke="#4a4a4a" strokeWidth="0.8" />
          {/* LED Power */}
          <circle cx="120" cy="40" r="2" fill={online ? '#ffffff' : '#333333'} />
        </svg>
      </div>
    );
  }

  // Render Monólito para TV / Consola / Impressora 3D / Outros
  return (
    <div className="relative w-56 h-56 flex items-center justify-center select-none">
      <div className="absolute bottom-5 w-44 h-8 rounded-full bg-black/90 blur-xl" />
      <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-[0_20px_35px_rgba(0,0,0,0.95)]">
        <rect x="36" y="54" width="168" height="106" rx="10" fill="#121212" stroke="#3a3a3a" strokeWidth="1.5" />
        <rect x="44" y="62" width="152" height="90" rx="6" fill="#080808" stroke="#222222" strokeWidth="1" />
        <path d="M 96 160 L 88 182 L 152 182 L 144 160 Z" fill="#1e1e1e" stroke="#333333" strokeWidth="1" />
        <circle cx="120" cy="156" r="2" fill={online ? '#ffffff' : '#333333'} />
      </svg>
    </div>
  );
};