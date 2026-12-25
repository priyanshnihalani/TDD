import React from 'react';
import { motion } from 'framer-motion';

export const ChapterIllustration: React.FC<{ chapter: 1 | 2 | 3 | 4 | 5 }> = ({ chapter }) => {
  return (
    <svg
      viewBox="0 0 460 320"
      className="w-full h-auto rounded-2xl border border-[#DCD7CC] bg-[#F7F5EF]"
      role="img"
      aria-label={`Chapter ${chapter} illustration`}
    >
      <defs>
        <filter id="paperShadow" x="-10%" y="-10%" width="125%" height="125%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#22252A" floodOpacity="0.12" />
        </filter>
        <filter id="paperShadowSoft" x="-10%" y="-10%" width="125%" height="125%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#34495E" floodOpacity="0.09" />
        </filter>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B7CBDD" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#F7F5EF" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Atmospheric sky */}
      <rect width="460" height="320" fill="url(#skyGrad)" />

      {/* Fine-line architectural grid */}
      <g stroke="#34495E" strokeOpacity="0.1" strokeWidth="0.75">
        <line x1="0" y1="80" x2="460" y2="80" />
        <line x1="0" y1="160" x2="460" y2="160" />
        <line x1="0" y1="240" x2="460" y2="240" />
        <line x1="115" y1="0" x2="115" y2="320" />
        <line x1="230" y1="0" x2="230" y2="320" />
        <line x1="345" y1="0" x2="345" y2="320" />
      </g>

      {/* Distant paper hills */}
      <path
        d="M0 245 Q110 205 230 232 T460 215 L460 320 L0 320 Z"
        fill="#A8B6A0"
        opacity="0.35"
      />
      <path
        d="M0 272 Q150 242 290 264 T460 254 L460 320 L0 320 Z"
        fill="#FFFFFF"
        filter="url(#paperShadowSoft)"
      />

      {chapter === 1 && (
        <g>
          {/* Chapter 1: Discover the Problem — Client & Engineer at Discovery Table */}
          <rect x="64" y="92" width="140" height="118" rx="14" fill="#FFFFFF" filter="url(#paperShadow)" />
          <rect x="82" y="112" width="64" height="8" rx="4" fill="#B7CBDD" />
          <rect x="82" y="128" width="96" height="6" rx="3" fill="#DCD7CC" />
          <rect x="82" y="142" width="84" height="6" rx="3" fill="#DCD7CC" />
          <circle cx="170" cy="176" r="14" fill="#D7AE78" filter="url(#paperShadowSoft)" />

          {/* Connecting fine line */}
          <motion.path
            d="M204 150 C235 150, 235 128, 268 128"
            fill="none"
            stroke="#34495E"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          />

          <rect x="268" y="76" width="130" height="140" rx="14" fill="#34495E" filter="url(#paperShadow)" />
          <circle cx="333" cy="126" r="24" fill="#F7F5EF" />
          <path d="M296 196 C298 164, 368 164, 370 196 Z" fill="#A8B6A0" />
          <circle cx="382" cy="96" r="12" fill="#C5D96A" filter="url(#paperShadowSoft)" />
        </g>
      )}

      {chapter === 2 && (
        <g>
          {/* Chapter 2: Design the Solution — Symmetric Centered Paper Architecture */}
          <path
            d="M162 104 C172 104, 170 154, 180 154"
            fill="none"
            stroke="#34495E"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <path
            d="M280 154 C290 154, 288 104, 298 104"
            fill="none"
            stroke="#34495E"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <line
            x1="230"
            y1="186"
            x2="230"
            y2="212"
            stroke="#22252A"
            strokeWidth="1.5"
          />

          <rect x="62" y="72" width="100" height="64" rx="10" fill="#FFFFFF" filter="url(#paperShadow)" />
          <text
            x="112"
            y="104"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#22252A"
          >
            RULES
          </text>

          <rect x="180" y="122" width="100" height="64" rx="10" fill="#B7CBDD" filter="url(#paperShadow)" />
          <text
            x="230"
            y="154"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#22252A"
          >
            RAG / LLM
          </text>

          <rect x="298" y="72" width="100" height="64" rx="10" fill="#C5D96A" filter="url(#paperShadow)" />
          <text
            x="348"
            y="104"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#22252A"
          >
            GUARDRAIL
          </text>

          <rect x="135" y="212" width="190" height="38" rx="10" fill="#22252A" filter="url(#paperShadowSoft)" />
          <text
            x="230"
            y="231"
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
            fill="#F7F5EF"
          >
            DETERMINISTIC CORE
          </text>
        </g>
      )}

      {chapter === 3 && (
        <g>
          {/* Chapter 3: Build with AI — Code & Pair-Engineering */}
          <rect x="70" y="64" width="210" height="168" rx="14" fill="#22252A" filter="url(#paperShadow)" />
          <circle cx="90" cy="84" r="4" fill="#D7AE78" />
          <circle cx="104" cy="84" r="4" fill="#C5D96A" />
          <circle cx="118" cy="84" r="4" fill="#B7CBDD" />
          <rect x="90" y="108" width="120" height="8" rx="4" fill="#A8B6A0" />
          <rect x="90" y="128" width="160" height="8" rx="4" fill="#B7CBDD" opacity="0.6" />
          <rect x="90" y="148" width="96" height="8" rx="4" fill="#C5D96A" />
          <rect x="90" y="168" width="140" height="8" rx="4" fill="#F7F5EF" opacity="0.4" />

          <rect x="256" y="112" width="136" height="120" rx="14" fill="#FFFFFF" filter="url(#paperShadow)" />
          <circle cx="324" cy="148" r="16" fill="#D7AE78" />
          <rect x="278" y="178" width="92" height="8" rx="4" fill="#34495E" />
          <rect x="278" y="194" width="68" height="8" rx="4" fill="#A8B6A0" />
        </g>
      )}

      {chapter === 4 && (
        <g>
          {/* Chapter 4: Present to the Client — Executive Boardroom */}
          <rect x="64" y="66" width="212" height="142" rx="12" fill="#FFFFFF" filter="url(#paperShadow)" />
          <polyline
            points="92,172 132,146 168,156 218,108 250,118"
            fill="none"
            stroke="#34495E"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="218" cy="108" r="6" fill="#C5D96A" stroke="#22252A" strokeWidth="1.5" />
          <rect x="296" y="88" width="104" height="132" rx="14" fill="#D7AE78" filter="url(#paperShadow)" />
          <circle cx="348" cy="132" r="20" fill="#F7F5EF" />
          <path d="M316 196 C320 168, 376 168, 380 196 Z" fill="#22252A" />
        </g>
      )}

      {chapter === 5 && (
        <g>
          {/* Chapter 5: Deliver Real Business Value — Verified Production */}
          <rect x="90" y="72" width="280" height="164" rx="16" fill="#FFFFFF" filter="url(#paperShadow)" />
          <circle cx="152" cy="154" r="36" fill="#C5D96A" filter="url(#paperShadowSoft)" />
          <path
            d="M137 154 L148 165 L169 143"
            fill="none"
            stroke="#22252A"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="212" y="118" width="128" height="12" rx="6" fill="#22252A" />
          <rect x="212" y="144" width="108" height="8" rx="4" fill="#A8B6A0" />
          <rect x="212" y="164" width="90" height="8" rx="4" fill="#B7CBDD" />
          <rect x="212" y="186" width="72" height="18" rx="9" fill="#F7F5EF" stroke="#DCD7CC" />
        </g>
      )}
    </svg>
  );
};

export const MissionIllustration: React.FC<{ category: string }> = ({ category }) => {
  const accent =
    category.includes('Security') || category.includes('Debugging')
      ? '#34495E'
      : category.includes('RAG') || category.includes('Document')
      ? '#B7CBDD'
      : category.includes('Support') || category.includes('Workflow')
      ? '#C5D96A'
      : '#D7AE78';

  return (
    <svg viewBox="0 0 120 72" className="w-24 h-14 shrink-0 rounded-lg border border-[#DCD7CC] bg-[#F7F5EF]">
      <rect width="120" height="72" fill="#F7F5EF" />
      <rect x="14" y="16" width="44" height="40" rx="6" fill="#FFFFFF" stroke="#DCD7CC" />
      <circle cx="82" cy="36" r="18" fill={accent} opacity="0.85" />
      <path d="M58 36 L68 36" stroke="#22252A" strokeWidth="1.5" strokeDasharray="3 2" />
      <rect x="22" y="26" width="24" height="4" rx="2" fill="#22252A" />
      <rect x="22" y="34" width="18" height="4" rx="2" fill="#A8B6A0" />
      <rect x="22" y="42" width="28" height="4" rx="2" fill="#B7CBDD" />
    </svg>
  );
};

export const ArchitectureLineDiagram: React.FC<{ architectureType: string }> = ({
  architectureType,
}) => {
  return (
    <div className="rounded-xl border border-[#DCD7CC] bg-[#F7F5EF] p-4">
      <div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6A61] mb-2">
        System Topology · {architectureType}
      </div>
      <svg viewBox="0 0 520 90" className="w-full h-auto">
        <rect x="8" y="20" width="104" height="48" rx="8" fill="#FFFFFF" stroke="#22252A" strokeWidth="1.2" />
        <text x="22" y="48" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#22252A">
          INPUT / PII
        </text>

        <line x1="112" y1="44" x2="146" y2="44" stroke="#34495E" strokeWidth="1.4" strokeDasharray="3 3" />

        <rect x="146" y="20" width="108" height="48" rx="8" fill="#B7CBDD" fillOpacity="0.45" stroke="#34495E" strokeWidth="1.2" />
        <text x="164" y="48" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#22252A">
          VALIDATOR
        </text>

        <line x1="254" y1="44" x2="288" y2="44" stroke="#34495E" strokeWidth="1.4" strokeDasharray="3 3" />

        <rect x="288" y="20" width="104" height="48" rx="8" fill="#C5D96A" fillOpacity="0.5" stroke="#22252A" strokeWidth="1.2" />
        <text x="304" y="48" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#22252A">
          AI ENGINE
        </text>

        <line x1="392" y1="44" x2="424" y2="44" stroke="#34495E" strokeWidth="1.4" strokeDasharray="3 3" />

        <rect x="424" y="20" width="88" height="48" rx="8" fill="#22252A" />
        <text x="444" y="48" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#F7F5EF">
          HITL
        </text>
      </svg>
    </div>
  );
};
