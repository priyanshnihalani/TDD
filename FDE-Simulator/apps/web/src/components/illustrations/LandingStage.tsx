import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ClientIllustration } from '../client/ClientIllustration';
import { EmotionState, PersonaRoleType } from '../../types';

const WORKBENCH_NODES = [
  {
    id: 'brief',
    label: '01. Discovery',
    code: `const policy = {\n  maxAutoRefund: 1500,\n  monthlyCapINR: 35000,\n};`,
  },
  {
    id: 'router',
    label: '02. Router',
    code: `if (req.refund > 1500) {\n  return route("HUMAN_QUEUE");\n}\nreturn llm.resolve(req);`,
  },
  {
    id: 'eval',
    label: '03. Evals',
    code: `expect(evals.unauthorized).toBe(0);\nexpect(evals.passRate).toBe(1);`,
  },
];

export const HeroPipelineScene: React.FC = () => {
  const [activeNodeId, setActiveNodeId] = useState<string>('router');
  const activeNode =
    WORKBENCH_NODES.find((n) => n.id === activeNodeId) || WORKBENCH_NODES[1];

  return (
    <div className="relative pl-10 pb-6">
      {/* Architectural Building Elevation Sketch Peeking Behind Left Edge */}
      <svg
        viewBox="0 0 140 160"
        className="hidden sm:block absolute -left-2 bottom-2 w-32 h-36 text-[#23211E]/45 pointer-events-none z-0"
      >
        <path
          d="M20 135 L20 65 L65 30 L110 65 L110 135 Z M42 135 L42 90 L68 90 L68 135 M78 75 L96 75 L96 96 L78 96 Z"
          fill="#EDE4D3"
          fillOpacity="0.65"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line x1="8" y1="135" x2="128" y2="135" stroke="currentColor" strokeWidth="1.2" />
        <line x1="12" y1="65" x2="12" y2="135" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 2" />
      </svg>

      {/* Cobalt Blueprint Mat Extending Below Drafting Sheet */}
      <div
        className="absolute left-6 right-0 top-8 bottom-0 bg-[#215294] border-2 border-[#183C6E] shadow-[4px_6px_0_0_rgba(24,60,110,0.28)]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      />

      {/* White Drafting Sheet: Interactive Node-and-Blueprint Workbench Panel */}
      <div
        className="relative z-10 border-2 border-[#23211E] bg-[#FAF8F2] shadow-[4px_5px_0_0_rgba(35,33,30,0.3)]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(35,33,30,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(35,33,30,0.05) 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
      >
        {/* Top Title Strip */}
        <div className="px-4 py-2 bg-[#E9E2D2] border-b-2 border-[#23211E] flex items-center justify-between">
          <span className="font-mono text-[11px] font-bold text-[#23211E]">
            Interactive Node-and-Blueprint Workbench Panel
          </span>
          <div className="flex items-center gap-1.5">
            <span className="w-6 h-6 rounded-full bg-[#2E5E4E] border border-[#23211E] text-[#FAF8F2] font-mono text-[7px] font-bold flex items-center justify-center rotate-[-8deg]">
              84%
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#4F6D48] border border-[#23211E] text-[#FAF8F2] font-mono text-[8px] font-bold uppercase">
              VERIFIED
            </span>
          </div>
        </div>

        {/* Rich Multi-Node Graph Canvas */}
        <div className="p-4 sm:p-5 grid grid-cols-12 gap-3.5 items-stretch">
          {/* Left 4 Columns: Stacked Area Chart + Dark Mini Terminal */}
          <div className="col-span-4 flex flex-col justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveNodeId('brief')}
              className={`cursor-pointer text-left border-2 p-2 bg-white transition-all ${
                activeNodeId === 'brief'
                  ? 'border-[#2E5E4E] shadow-[2px_2px_0_0_#2E5E4E]'
                  : 'border-[#23211E]/80 hover:border-[#23211E]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[8px] font-bold text-[#23211E]">01. BRIEF</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#2E5E4E]" />
              </div>
              <svg viewBox="0 0 110 46" className="w-full h-12 bg-[#EEF2EE] border border-[#23211E]/20">
                <polyline
                  fill="rgba(46,94,78,0.24)"
                  stroke="#2E5E4E"
                  strokeWidth="1.6"
                  points="0,42 18,30 36,34 56,18 74,22 92,10 110,14 110,46 0,46"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setActiveNodeId('router')}
              className={`cursor-pointer text-left border-2 p-2 bg-white transition-all ${
                activeNodeId === 'router'
                  ? 'border-[#2E5E4E] shadow-[2px_2px_0_0_#2E5E4E]'
                  : 'border-[#23211E]/80 hover:border-[#23211E]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-[8px] font-bold text-[#23211E]">02. TRAFFIC</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#215294]" />
              </div>
              <svg viewBox="0 0 110 40" className="w-full h-10 bg-[#F3EFE6] border border-[#23211E]/20">
                <polyline
                  fill="none"
                  stroke="#215294"
                  strokeWidth="1.8"
                  points="4,32 28,22 52,25 76,12 104,8"
                />
                <circle cx="76" cy="12" r="2.5" fill="#9C5B2E" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => setActiveNodeId('eval')}
              className={`cursor-pointer text-left border-2 p-2.5 bg-[#1F2124] text-[#D8D3C8] font-mono text-[8px] transition-all ${
                activeNodeId === 'eval'
                  ? 'border-[#2E5E4E] shadow-[2px_2px_0_0_#2E5E4E]'
                  : 'border-[#23211E]'
              }`}
            >
              <div className="text-emerald-400 mb-0.5">$ npm test</div>
              <div>16/16 evals passed</div>
              <div className="text-slate-400">0 policy leaks</div>
            </button>
          </div>

          {/* Middle 3 Columns: Secondary Telemetry Nodes */}
          <div className="col-span-3 flex flex-col justify-between gap-3 pt-4 pb-2">
            <div className="border-2 border-[#23211E]/80 p-2 bg-white">
              <div className="font-mono text-[8px] font-bold text-[#23211E] mb-1">TRUST 84%</div>
              <svg viewBox="0 0 90 36" className="w-full h-10 bg-[#EEF3EE] border border-[#23211E]/20">
                <polyline
                  fill="rgba(46,94,78,0.2)"
                  stroke="#2E5E4E"
                  strokeWidth="1.5"
                  points="0,32 20,24 45,26 70,12 90,8 90,36 0,36"
                />
              </svg>
            </div>

            <div className="border-2 border-[#23211E]/80 p-2 bg-white">
              <div className="font-mono text-[8px] font-bold text-[#23211E] mb-1">CAP ₹28.4k</div>
              <svg viewBox="0 0 90 36" className="w-full h-10 bg-[#F5EFE4] border border-[#23211E]/20">
                <polyline
                  fill="none"
                  stroke="#9C5B2E"
                  strokeWidth="1.6"
                  points="4,28 24,20 48,22 70,14 86,10"
                />
              </svg>
            </div>
          </div>

          {/* Right 5 Columns: Dark Code Window + Mini Flowchart */}
          <div className="col-span-5 flex flex-col justify-between gap-3">
            <div className="flex-1 border-2 border-[#23211E] bg-[#1F2124] text-[#E6E1D6] p-3 font-mono text-[9.5px] leading-relaxed">
              <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/15 text-[8px] text-emerald-300">
                <span>{activeNode.label.toUpperCase()}</span>
                <span>ZOD_STRICT</span>
              </div>
              <pre className="whitespace-pre-wrap">{activeNode.code}</pre>
            </div>

            {/* Bottom-Right Mini Flowchart Diagram */}
            <div className="border border-[#23211E]/60 bg-white p-2.5 flex items-center justify-between font-mono text-[8px] text-[#23211E]">
              <span className="px-1.5 py-0.5 border border-[#23211E] bg-[#EDE4D3]">REQ</span>
              <span>→</span>
              <span className="px-1.5 py-0.5 border border-[#23211E] bg-[#2E5E4E] text-white">GATE</span>
              <span>→</span>
              <span className="px-1.5 py-0.5 border border-[#23211E] bg-[#EDF1F7]">LLM</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ConsoleChapterMeta {
  roleType: PersonaRoleType;
  emotion: EmotionState;
  clientName: string;
  statusText: string;
  lines: string[];
}

const CONSOLE_CHAPTERS: ConsoleChapterMeta[] = [
  {
    roleType: 'business_owner',
    emotion: 'concerned',
    clientName: 'Meera Nair · SwiftCart',
    statusText: 'OK',
    lines: [
      'Simulating Client Response...',
      'Constraint captured: refunds > ₹1,500 => HUMAN_QUEUE',
      'Monthly budget ceiling locked at ₹35,000',
      '> Ready to architect deterministic gate.',
    ],
  },
  {
    roleType: 'operations_manager',
    emotion: 'confident',
    clientName: 'Rajesh Verma · MedLine Ops',
    statusText: 'OK',
    lines: [
      'Separating deterministic rules from LLM...',
      'Zod schema validation: STRICT_MODE',
      'Fallback queue wired for Sunday ERP downtime',
      '> Estimated spend: ₹28.4k/mo (within cap).',
    ],
  },
  {
    roleType: 'product_manager',
    emotion: 'happy',
    clientName: 'Ananya Rao · PulseCloud',
    statusText: 'OK',
    lines: [
      'Running isolated sandbox test suite...',
      '[PASS] test_refund_cap_1500 (12ms)',
      '[PASS] test_prompt_injection_shield (8ms)',
      '> 16/16 automated checks verified.',
    ],
  },
  {
    roleType: 'cto',
    emotion: 'skeptical',
    clientName: 'Arjun Mehta · CTO, FinVault',
    statusText: 'OK',
    lines: [
      'CTO Challenge #4: "What if LLM returns invalid JSON?"',
      'Defense: Zod parser catches error -> deterministic retry',
      'Trust Score: 92% · Clarity: 9/10',
      '> Executive sign-off granted.',
    ],
  },
  {
    roleType: 'business_owner',
    emotion: 'impressed',
    clientName: 'Meera Nair · SwiftCart',
    statusText: 'OK',
    lines: [
      'Production deployment verified.',
      'Ticket deflection: 64% auto-resolved',
      'Unauthorized refunds: 0',
      '> +400 XP awarded · Level 2 Unlocked!',
    ],
  },
];

export const ChapterVisualStage: React.FC<{
  activeChapter: number;
  onSelectChapter?: (idx: number) => void;
}> = ({ activeChapter, onSelectChapter }) => {
  const idx = Math.max(0, Math.min(4, activeChapter));
  const data = CONSOLE_CHAPTERS[idx];
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    if (!isPlaying || !onSelectChapter) return;
    const timer = window.setInterval(() => {
      onSelectChapter((idx + 1) % 5);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [isPlaying, idx, onSelectChapter]);

  const displayedEmotion: EmotionState = isRecording ? 'impressed' : data.emotion;

  return (
    <div className="relative pb-6">
      {/* Colored Braided Wires Plugged Into Console Jacks & Sweeping Off-Screen */}
      <svg
        viewBox="0 0 420 72"
        className="hidden sm:block absolute left-[calc(100%-82px)] -bottom-4 w-[420px] h-[72px] pointer-events-none z-20"
      >
        <path
          d="M 10 8 C 30 48, 120 56, 220 34 C 300 18, 360 32, 420 26"
          fill="none"
          stroke="#B9382C"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M 30 8 C 52 54, 145 46, 240 40 C 315 35, 368 20, 420 16"
          fill="none"
          stroke="#215294"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M 50 8 C 72 44, 150 64, 255 48 C 325 38, 375 44, 420 38"
          fill="none"
          stroke="#2E5E4E"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Retro-Industrial Tan Metal Console */}
      <div className="relative z-10 rounded-xs border-2 border-[#23211E] bg-[#DDD0BA] shadow-[5px_6px_0_0_rgba(35,33,30,0.22)] overflow-hidden">
        {/* Console Title Bar */}
        <div className="px-4 py-2 bg-[#CBB99B] border-b-2 border-[#23211E] flex items-center justify-between">
          <span className="font-mono text-xs font-bold text-[#23211E]">
            Live Interactive Simulation Console
          </span>
          <span className="w-5 h-5 rounded-xs bg-[#B9382C] border border-[#23211E] text-white font-mono text-[10px] font-bold flex items-center justify-center">
            ×
          </span>
        </div>

        <div className="p-4 space-y-3">
          {/* Client Portrait + Status */}
          <div className="rounded-xs border border-[#23211E]/35 bg-[#EDE4D3] p-2.5 flex items-center gap-3">
            <div className="w-14 h-14 rounded-xs border border-[#23211E] bg-[#FAF8F2] overflow-hidden shrink-0 flex items-center justify-center">
              <ClientIllustration
                roleType={data.roleType}
                emotion={displayedEmotion}
                size="sm"
                showHeader={false}
                interactionState={isPlaying ? 'celebrating' : isRecording ? 'listening' : 'idle'}
              />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#23211E]">
                Simulating Client Response
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="px-2 py-0.5 rounded-xs bg-[#2E5E4E] text-white font-mono text-[9px] font-bold">
                  Status
                </span>
                <span className="px-2 py-0.5 rounded-xs bg-white border border-[#23211E]/30 font-mono text-[9px] font-bold text-[#23211E]">
                  {isRecording ? 'REC ●' : isPlaying ? 'AUTO-RUN' : data.statusText}
                </span>
              </div>
            </div>
          </div>

          {/* Dark CRT Terminal Output */}
          <motion.div
            key={idx}
            initial={{ opacity: 0.6 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="rounded-xs border-2 border-[#23211E] bg-[#1D1F21] text-[#D7E0D5] p-3.5 font-mono text-[11px] leading-relaxed min-h-[120px]"
          >
            {data.lines.map((line, i) => (
              <div key={i} className={i === 3 ? 'text-emerald-400 font-semibold' : ''}>
                {line}
              </div>
            ))}
          </motion.div>

          {/* Bottom Playable Console Hardware Buttons & Jacks */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
              {[
                {
                  sym: '◀',
                  title: 'Previous stage',
                  active: false,
                  onClick: () => {
                    setIsPlaying(false);
                    onSelectChapter?.((idx + 4) % 5);
                  },
                },
                {
                  sym: '■',
                  title: 'Stop & reset to Stage 01',
                  active: false,
                  onClick: () => {
                    setIsPlaying(false);
                    setIsRecording(false);
                    onSelectChapter?.(0);
                  },
                },
                {
                  sym: '▶',
                  title: 'Auto-play all 5 stages',
                  active: isPlaying,
                  onClick: () => setIsPlaying(true),
                },
                {
                  sym: '❚❚',
                  title: 'Pause',
                  active: !isPlaying && idx > 0,
                  onClick: () => setIsPlaying(false),
                },
                {
                  sym: '●',
                  title: 'Toggle live client ping',
                  active: isRecording,
                  onClick: () => setIsRecording((r) => !r),
                },
              ].map((btn) => (
                <motion.button
                  key={btn.sym}
                  type="button"
                  title={btn.title}
                  aria-label={btn.title}
                  whileTap={{ y: 2 }}
                  onClick={btn.onClick}
                  className={`cursor-pointer w-7 h-7 rounded-xs border border-[#23211E] font-mono text-[10px] font-bold flex items-center justify-center transition-all ${
                    btn.active
                      ? 'bg-[#2E5E4E] text-white translate-y-[2px] shadow-none'
                      : 'bg-[#E8DEC9] text-[#23211E] shadow-[0_2px_0_0_#23211E] hover:bg-[#FAF8F2]'
                  }`}
                >
                  {btn.sym}
                </motion.button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`w-3 h-3 rounded-full border border-[#23211E] ${
                  isRecording ? 'bg-[#EF4444] animate-ping' : 'bg-[#B9382C]'
                }`}
              />
              <span className="w-3 h-3 rounded-full bg-[#215294] border border-[#23211E]" />
              <span
                className={`w-3 h-3 rounded-full border border-[#23211E] ${
                  isPlaying ? 'bg-[#10B981] animate-pulse' : 'bg-[#2E5E4E]'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
