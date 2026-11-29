'use client';

import React from 'react';
import { ItemCategory } from '@/src/types/game';

interface ItemVisualProps {
  category: ItemCategory;
  accentColor: string;
}

/**
 * Crisp, studio-lit luxury item preview artwork for the Auction Ledger.
 * Uses multi-stop gradients, specular facets, and rim lighting on a dark velvet backdrop.
 */
export function ItemVisual({ category, accentColor }: ItemVisualProps) {
  return (
    <div
      className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#0d0806]"
      style={{
        boxShadow: `inset 0 0 22px ${accentColor}33, 0 6px 16px rgba(0,0,0,0.6)`,
      }}
    >
      {/* Studio radial spotlight */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${accentColor}55 0%, transparent 72%)`,
        }}
      />

      <svg viewBox="0 0 64 64" className="relative h-12 w-12 drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]">
        <defs>
          <linearGradient id={`gold-${category}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="45%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
          <linearGradient id={`ice-${category}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="40%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id={`porcelain-${category}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="55%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
        </defs>

        {category === 'diamond' && (
          <g>
            <polygon points="18,18 46,18 54,28 32,52 10,28" fill={`url(#ice-${category})`} />
            <polygon points="18,18 46,18 40,28 24,28" fill="#bae6fd" opacity="0.85" />
            <polygon points="24,28 40,28 32,52" fill="#0284c7" opacity="0.7" />
            <polygon points="10,28 24,28 32,52" fill="#38bdf8" opacity="0.55" />
            <line x1="10" y1="28" x2="54" y2="28" stroke="#e0f2fe" strokeWidth="1" opacity="0.7" />
          </g>
        )}

        {category === 'crown' && (
          <g>
            <path
              d="M12,44 L10,22 L22,32 L32,16 L42,32 L54,22 L52,44 Z"
              fill={`url(#gold-${category})`}
              stroke="#fef08a"
              strokeWidth="1"
            />
            <rect x="12" y="42" width="40" height="6" rx="2" fill="#b45309" />
            <circle cx="32" cy="34" r="3.5" fill="#10b981" />
            <circle cx="20" cy="36" r="2.2" fill="#34d399" />
            <circle cx="44" cy="36" r="2.2" fill="#34d399" />
          </g>
        )}

        {category === 'egg' && (
          <g>
            <ellipse cx="32" cy="31" rx="15" ry="20" fill={`url(#gold-${category})`} />
            <path d="M17,31 Q32,37 47,31" fill="none" stroke="#dc2626" strokeWidth="3" />
            <circle cx="32" cy="24" r="3" fill="#ef4444" />
            <rect x="24" y="49" width="16" height="4" rx="1.5" fill="#b45309" />
          </g>
        )}

        {category === 'vase' && (
          <g>
            <path
              d="M25,12 L39,12 L36,20 C44,24 46,36 39,48 L25,48 C18,36 20,24 28,20 Z"
              fill={`url(#porcelain-${category})`}
            />
            <ellipse cx="32" cy="12" rx="7" ry="2.2" fill="#e2e8f0" />
            <path d="M22,32 Q32,27 42,32" fill="none" stroke="#1e40af" strokeWidth="2.5" />
          </g>
        )}

        {category === 'watch' && (
          <g>
            <circle cx="32" cy="14" r="4" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
            <circle cx="32" cy="34" r="16" fill={`url(#gold-${category})`} />
            <circle cx="32" cy="34" r="12.5" fill="#faf5e8" />
            <line x1="32" y1="34" x2="32" y2="25" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <line x1="32" y1="34" x2="39" y2="37" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}

        {category === 'compass' && (
          <g>
            <circle cx="32" cy="32" r="18" fill={`url(#gold-${category})`} />
            <circle cx="32" cy="32" r="14" fill="#1e1b18" />
            <polygon points="32,20 35,32 32,44 29,32" fill="#ef4444" />
            <polygon points="32,32 35,32 32,44 29,32" fill="#e2e8f0" />
          </g>
        )}

        {category === 'goblet' && (
          <g>
            <path d="M18,16 L46,16 C45,30 39,34 32,34 C25,34 19,30 18,16 Z" fill={`url(#gold-${category})`} />
            <rect x="29.5" y="34" width="5" height="12" fill="#d97706" />
            <ellipse cx="32" cy="48" rx="11" ry="3.5" fill={`url(#gold-${category})`} />
          </g>
        )}

        {category === 'astrolabe' && (
          <g>
            <circle cx="32" cy="12" r="3.5" fill="none" stroke="#fbbf24" strokeWidth="2" />
            <circle cx="32" cy="33" r="16" fill="none" stroke={`url(#gold-${category})`} strokeWidth="4" />
            <circle cx="32" cy="33" r="10" fill="none" stroke="#f59e0b" strokeWidth="2" />
            <line x1="20" y1="45" x2="44" y2="21" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}

        {!['diamond', 'crown', 'egg', 'vase', 'watch', 'compass', 'goblet', 'astrolabe'].includes(
          category
        ) && (
          <g>
            <polygon
              points="32,12 48,24 44,46 20,46 16,24"
              fill={accentColor}
              opacity="0.9"
              stroke="#ffffff"
              strokeWidth="1.2"
              strokeOpacity="0.45"
            />
            <polygon points="32,12 48,24 32,30 16,24" fill="#ffffff" opacity="0.22" />
          </g>
        )}
      </svg>
    </div>
  );
}
