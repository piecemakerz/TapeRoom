import React from 'react';
import type { Role } from '../types';

export function championInitials(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  if (!cleaned) return '??';
  const words = cleaned.split(/\s+/);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

export const RoleIcon: React.FC<{ role: Role | string; className?: string }> = ({ role, className }) => {
  const cls = className ? `role-emblem ${className}` : 'role-emblem';
  switch (role) {
    case 'TOP':
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden="true">
          <path d="M3 12.5V3H12.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="8.5" y="8.5" width="4" height="4" rx="1" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'JGL':
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden="true">
          <path d="M8 2L13 8L8 14L3 8L8 2Z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="8" cy="8" r="2.1" fill="currentColor" />
        </svg>
      );
    case 'MID':
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden="true">
          <path d="M3 13L13 3" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="4.2" cy="4.2" r="1.5" fill="currentColor" opacity="0.35" />
          <circle cx="11.8" cy="11.8" r="1.5" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'BOT':
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden="true">
          <path d="M13 3.5V13H3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="3.5" y="3.5" width="4" height="4" rx="1" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'SUP':
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden="true">
          <path d="M8 2L13 4.8V8.8C13 11.7 10.7 13.4 8 14.4C5.3 13.4 3 11.7 3 8.8V4.8L8 2Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" opacity="0.7" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" className={cls} aria-hidden="true">
          <circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      );
  }
};

export const TeamHexCrest: React.FC<{ tag: string; selfScout?: boolean }> = ({ tag, selfScout = false }) => {
  const id = React.useId().replace(/:/g, '');
  const fontSize = tag.length >= 4 ? 14 : tag.length === 3 ? 16 : 18;
  return (
    <svg viewBox="0 0 64 64" className="team-hex-crest" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={selfScout ? '#5cd4ff' : '#38bdf8'} />
          <stop offset="55%" stopColor={selfScout ? '#00aeef' : '#0284c7'} />
          <stop offset="100%" stopColor={selfScout ? '#f2b949' : '#6366f1'} />
        </linearGradient>
        <linearGradient id={`${id}-bg`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1b2638" />
          <stop offset="100%" stopColor="#0d111b" />
        </linearGradient>
      </defs>
      <polygon points="32,3 58,17 58,47 32,61 6,47 6,17" fill={`url(#${id}-bg)`} stroke={`url(#${id}-rim)`} strokeWidth="2.4" />
      <polygon points="32,9 52,20 52,44 32,55 12,44 12,20" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <text x="32" y="37" textAnchor="middle" fill="#ffffff" fontSize={fontSize} fontWeight="800" className="mono">
        {tag}
      </text>
    </svg>
  );
};

export const RadialGauge: React.FC<{
  pct: number | null;
  stroke: string;
  label: string;
  valueText: string;
  subText: string;
  valueClass?: string;
}> = ({ pct, stroke, label, valueText, subText, valueClass }) => {
  const clamped = pct === null ? 0 : Math.max(0, Math.min(100, pct));
  const circumference = 2 * Math.PI * 17;
  const offset = circumference * (1 - clamped / 100);
  return (
    <div className="hero-gauge-tile">
      <svg viewBox="0 0 44 44" className="hero-gauge-svg" aria-hidden="true">
        <circle cx="22" cy="22" r="17" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4.4" />
        {pct !== null && (
          <circle
            cx="22"
            cy="22"
            r="17"
            fill="none"
            stroke={stroke}
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeDasharray={circumference.toFixed(1)}
            strokeDashoffset={offset.toFixed(1)}
          />
        )}
      </svg>
      <div className="hero-gauge-copy">
        <span className="hero-gauge-label">{label}</span>
        <strong className={`hero-gauge-val mono ${valueClass ?? ''}`}>{valueText}</strong>
        <span className="hero-gauge-sub mono">{subText}</span>
      </div>
    </div>
  );
};

export const ChampionMedallion: React.FC<{ champion: string; role: Role | string; size?: 'sm' | 'md' }> = ({
  champion,
  role,
  size = 'md',
}) => (
  <span
    className={`champ-medallion role-${String(role).toLowerCase()} ${size} mono`}
    aria-hidden="true"
  >
    {championInitials(champion)}
  </span>
);
