import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll } from 'framer-motion';
import { ArrowRight, Lock, Shield } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ClientIllustration, EMOTION_META } from '../components/client/ClientIllustration';
import {
  ChapterVisualStage,
  HeroPipelineScene,
} from '../components/illustrations/LandingStage';
import { BrandLogo } from '../components/ui/BrandLogo';
import { EmotionState } from '../types';

const CHAPTERS = [
  {
    num: '01',
    title: 'Discover the Problem',
    subtitle: 'Uncover hidden requirements before writing code.',
    body: 'Clients rarely hand over clean technical specs. Interview skeptical CTOs, ROI-driven founders, and ops leads by text or voice to reveal PII boundaries, legacy APIs, and human-approval limits.',
  },
  {
    num: '02',
    title: 'Design the Solution',
    subtitle: 'Let the business problem determine the architecture.',
    body: 'Not every problem needs an autonomous agent. Separate deterministic rules and validation from probabilistic LLM workflows, and justify your cost and latency trade-offs.',
  },
  {
    num: '03',
    title: 'Build with AI',
    subtitle: 'Code alongside an AI Partner that challenges weak choices.',
    body: 'Connect your GitHub repository, work through mission-specific tasks, and test logic safely in the isolated Sandbox—without skipping edge cases.',
  },
  {
    num: '04',
    title: 'Present to the Client',
    subtitle: 'Defend reliability, cost, and limitations live.',
    body: 'Face 8 executive Q&A challenges on invalid JSON, hallucinations, API outages, and 100k/month scaling—scored on clarity, accuracy, and honesty.',
  },
  {
    num: '05',
    title: 'Deliver Real Business Value',
    subtitle: 'Verified by real tests, not empty claims.',
    body: 'Complete deployment readiness checks, submit actual automated test execution output, and unlock Level 2 & Level 3 stakeholders.',
  },
];

const SAMPLE_DIALOGUES: Record<string, string> = {
  'persona-business-owner':
    '“We get 2,000 tickets a day. Cut my support load by 60%, keep costs under ₹35k/month, and never promise unauthorized refunds.”',
  'persona-operations-manager':
    '“20% of vendor invoices are blurry mobile photos, and our ERP goes down Sunday nights. My team needs a 1-click override.”',
  'persona-product-manager':
    '“Our enterprise customer wants explainable scoring and 5 extra features by tomorrow. How do we ship without breaking quality?”',
  'persona-cto':
    '“Why use an LLM here instead of a cron script? Prove to me zero PII leaks outside our VPC and show me your deterministic fallback.”',
};

const PREVIEW_EMOTIONS: EmotionState[] = [
  'neutral',
  'happy',
  'impressed',
  'confused',
  'skeptical',
  'angry',
  'surprised',
  'relieved',
  'disappointed',
  'frustrated',
  'concerned',
  'confident',
];

export const LandingPage: React.FC = () => {
  const { missions, personas, progression, fetchInitialData } = useAppStore();
  const { scrollYProgress } = useScroll();

  const [activeChapter, setActiveChapter] = useState(0);
  const [selectedPersonaId, setSelectedPersonaId] = useState('persona-business-owner');
  const [previewEmotion, setPreviewEmotion] = useState<EmotionState | null>(null);

  useEffect(() => {
    if (missions.length === 0 || personas.length === 0) {
      fetchInitialData();
    }
  }, [fetchInitialData, missions.length, personas.length]);

  // Single-active chapter scroll spy (strictly 1 active chapter at all times)
  useEffect(() => {
    let rafId = 0;
    const updateActiveByScroll = () => {
      const targetY = window.innerHeight * 0.36;
      let bestIdx = 0;
      let bestDist = Infinity;

      CHAPTERS.forEach((ch, idx) => {
        const el = document.getElementById(`chapter-${ch.num}`);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const dist = Math.abs(center - targetY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      setActiveChapter((prev) => (prev === bestIdx ? prev : bestIdx));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateActiveByScroll);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const selectAndScrollChapter = (idx: number) => {
    setActiveChapter(idx);
    const ch = CHAPTERS[idx];
    const el = document.getElementById(`chapter-${ch.num}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const selectedPersona =
    personas.find((p) => p.id === selectedPersonaId) || personas[0];
  const activePersonaEmotion: EmotionState =
    previewEmotion || selectedPersona?.defaultEmotion || 'neutral';

  return (
    <div className="min-h-screen bg-[#F3EFE6] text-[#23211E]">
      {/* Top Scroll Progress Indicator */}
      <motion.div
        style={{ scaleX: scrollYProgress }}
        className="fixed top-0 left-0 right-0 h-[3px] bg-[#2E5E4E] origin-left z-50"
      />

      {/* Kraft Paper Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#E3D8C5]/95 backdrop-blur-sm border-b-2 border-[#23211E]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <Link to="/" className="hover:opacity-90 transition-opacity">
            <BrandLogo subtitle="AI SOLUTION ENGINEER SIM" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs font-bold text-[#23211E]">
            <a href="#story" className="hover:text-[#9C5B2E] transition-colors">
              Workflow
            </a>
            <a href="#missions" className="hover:text-[#9C5B2E] transition-colors">
              Missions
            </a>
            <a href="#stakeholders" className="hover:text-[#9C5B2E] transition-colors">
              Clients
            </a>
          </nav>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xs bg-[#9C5B2E] border-2 border-[#23211E] text-[#FAF8F2] text-xs font-bold shadow-[2px_2px_0_0_#23211E] hover:bg-[#854C24] active:translate-y-[1px] transition-all"
          >
            Enter Level Map
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* 1. Kraft Paper & Blueprint Hero */}
      <section className="relative bg-[#DFD4C1] border-b-2 border-[#23211E]">
        {/* Subtle Kraft Paper Cross-Hatch */}
        <div
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(#8C7E6A 0.75px, transparent 0.75px)',
            backgroundSize: '12px 12px',
          }}
        />
        <div className="max-w-6xl mx-auto px-6 pt-10 pb-8 lg:pt-12 lg:pb-0 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end relative z-10">
          {/* Left 5 Columns: Editorial Headline + Tactile CTAs */}
          <div className="lg:col-span-5 space-y-5 lg:pb-12">
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-[1.04] tracking-[-0.03em] text-[#23211E]">
              Master AI engineering by playing{' '}
              <span className="inline-block px-1.5 bg-[#EDE4D3] border-b-4 border-[#2E5E4E]">
                real client
              </span>{' '}
              quests.
            </h1>

            <p className="text-sm sm:text-[15px] text-[#3E3A34] leading-relaxed font-medium">
              Practice live discovery calls, wire deterministic + LLM guardrails, build with an AI partner, and defend your architecture to executive stakeholders.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xs bg-[#2E5E4E] border-2 border-[#23211E] text-[#FAF8F2] text-sm font-bold shadow-[3px_3px_0_0_#23211E] hover:bg-[#244B3E] active:translate-y-[1px] transition-all"
              >
                Enter Level Map
              </Link>
              <Link
                to="/scenarios"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xs bg-[#E8DEC9] border-2 border-[#215294] text-[#215294] text-sm font-bold shadow-[3px_3px_0_0_#215294] hover:bg-[#FAF8F2] active:translate-y-[1px] transition-all"
              >
                Try Client Drills
              </Link>
            </div>
          </div>

          {/* Right 7 Columns: Interactive Node-and-Blueprint Workbench Panel (Overlapping seam) */}
          <div className="lg:col-span-7 lg:translate-y-8">
            <HeroPipelineScene />
          </div>
        </div>
      </section>

      {/* 2. Five Stages of a Real Client Engagement (Pixel-Aligned Pipe Diagram + Retro Console) */}
      <section id="story" className="overflow-x-clip">
        <div className="max-w-6xl mx-auto px-6 pt-20 pb-14 lg:pt-24 lg:pb-18">
        <div className="max-w-2xl mb-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#23211E] tracking-tight">
            Five stages of a real client engagement
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left 6 Columns: Exact Pixel-Aligned 5-Stage Pipe Diagram */}
          <div className="lg:col-span-6">
            <div className="relative w-full sm:h-[310px]">
              {/* Winding Industrial Pipe SVG Backdrop (matches exact stage box centers) */}
              <svg
                viewBox="0 0 520 310"
                className="hidden sm:block absolute inset-0 w-full h-full pointer-events-none select-none z-0"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M 65 55 L 215 55 L 215 128 L 120 128 L 120 198 L 295 198 L 295 130 L 405 130 L 405 228 L 520 228"
                  fill="none"
                  stroke="#23211E"
                  strokeWidth="14"
                  strokeLinejoin="round"
                />
                <path
                  d="M 65 55 L 215 55 L 215 128 L 120 128 L 120 198 L 295 198 L 295 130 L 405 130 L 405 228 L 520 228"
                  fill="none"
                  stroke="#C5BEB0"
                  strokeWidth="9"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Interactive Stamped Stage Tags Positioned Exactly Over Pipe Joints */}
              <div className="grid grid-cols-2 gap-3 sm:block">
                {[
                  {
                    idx: 0,
                    num: '01',
                    sub: 'Discover',
                    pos: 'sm:left-[25px] sm:top-[18px]',
                    bg: 'bg-[#2E5E4E] text-[#FAF8F2]',
                  },
                  {
                    idx: 1,
                    num: '02',
                    sub: 'Scope',
                    pos: 'sm:left-[175px] sm:top-[18px]',
                    bg: 'bg-[#E6DCC8] text-[#23211E]',
                  },
                  {
                    idx: 2,
                    num: '03',
                    sub: 'Design',
                    pos: 'sm:left-[80px] sm:top-[160px]',
                    bg: 'bg-[#9C5B2E] text-[#FAF8F2]',
                  },
                  {
                    idx: 3,
                    num: '04',
                    sub: 'Present',
                    pos: 'sm:left-[255px] sm:top-[92px]',
                    bg: 'bg-[#5D666D] text-[#FAF8F2]',
                  },
                  {
                    idx: 4,
                    num: '05',
                    sub: 'Iterate',
                    pos: 'sm:left-[365px] sm:top-[190px]',
                    bg: 'bg-[#C88B4B] text-[#23211E]',
                  },
                ].map((st) => {
                  const isActive = activeChapter === st.idx;
                  return (
                    <button
                      key={st.num}
                      id={`chapter-${st.num}`}
                      type="button"
                      onClick={() => selectAndScrollChapter(st.idx)}
                      className={`cursor-pointer sm:absolute ${st.pos} text-left transition-transform ${
                        isActive ? 'scale-105 z-20' : 'hover:scale-102 z-10'
                      }`}
                    >
                      <div
                        className={`w-[78px] px-3 py-2 rounded-xs border-2 border-[#23211E] ${st.bg} ${
                          isActive
                            ? 'shadow-[4px_4px_0_0_#23211E] ring-2 ring-[#23211E]/25'
                            : 'shadow-[2px_2px_0_0_#23211E]'
                        }`}
                      >
                        <div className="font-mono text-[9px] uppercase opacity-80">Stage</div>
                        <div className="font-mono text-xl font-extrabold leading-none">
                          {st.num}
                        </div>
                      </div>
                      <div className="inline-block px-1 bg-[#F3EFE6] font-mono text-[11px] font-bold text-[#23211E] mt-1">
                        {st.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 6 Columns: Live Interactive Simulation Console */}
          <div className="lg:col-span-6">
            <ChapterVisualStage
              activeChapter={activeChapter}
              onSelectChapter={setActiveChapter}
            />
          </div>
        </div>
        </div>
      </section>

      {/* 3. Stamped Layered Dossier Mission Cards ("Real business problems, progressive levels") */}
      <section id="missions" className="border-t-2 border-[#23211E] bg-[#EDE7DA]">
        <div className="max-w-6xl mx-auto px-6 py-14 space-y-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#23211E] tracking-tight">
            Real business problems, progressive levels
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-9">
            {missions.slice(0, 6).map((mission, idx) => {
              const isUnlocked =
                !progression ||
                progression.unlockAllMode ||
                progression.unlockedMissionIds.includes(mission.id);

              const outerFrames = [
                'bg-[#D8C7A8]',
                'bg-[#C87D44]',
                'bg-[#3D69A8]',
                'bg-[#4C6B53]',
                'bg-[#9E8866]',
                'bg-[#355E4B]',
              ];
              const outerClass = outerFrames[idx % outerFrames.length];

              return (
                <Link
                  key={mission.id}
                  to={isUnlocked ? `/missions/${mission.id}` : '/dashboard'}
                  className="group relative block"
                >
                  {/* Colored Outer Stamp / Folder Frame */}
                  <div
                    className={`rounded-xs border-2 border-[#23211E] p-2 shadow-[4px_5px_0_0_rgba(35,33,30,0.22)] group-hover:-translate-y-1 transition-transform ${outerClass}`}
                  >
                    {/* Inner Cream Paper Card with Perforated Dashed Border */}
                    <div className="relative rounded-xs border border-dashed border-[#23211E]/60 bg-[#FAF6EC] p-4">
                      {/* Circular Postmark Stamp */}
                      <div className="absolute top-2.5 right-2.5 w-11 h-11 rounded-full border-2 border-dashed border-[#23211E]/35 flex flex-col items-center justify-center rotate-12">
                        <span className="font-mono text-[8px] font-bold text-[#23211E]/75">
                          LVL {idx + 1}
                        </span>
                        <span className="font-mono text-[7px] text-[#23211E]/55">
                          {isUnlocked ? 'OPEN' : 'LOCK'}
                        </span>
                      </div>

                      <div className="pr-11 space-y-2">
                        <h3 className="text-lg font-extrabold text-[#23211E] leading-snug">
                          {mission.title}
                        </h3>
                        <p className="text-xs text-[#4A463F] line-clamp-2 leading-relaxed">
                          {mission.problemStatement}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#23211E]/20 flex items-center justify-between font-mono text-[10px] font-bold text-[#23211E]">
                        <span>{mission.difficulty}</span>
                        <span>|</span>
                        <span>{mission.suggestedHours}</span>
                        <span>|</span>
                        <span>+{250 + idx * 50} XP</span>
                      </div>
                    </div>
                  </div>

                  {/* Hanging Dark Industrial Tab Below Card */}
                  <div className="mx-auto w-fit -mt-0.5 px-3 py-0.5 rounded-b-xs bg-[#2B2E33] border-x-2 border-b-2 border-[#23211E] font-mono text-[9px] font-bold text-[#FAF8F2]">
                    {isUnlocked ? 'Open Dossier →' : (
                      <span className="inline-flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Locked · Level {idx + 1}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Paperclipped Passport Cards + Priority Inspection Drawer */}
      <section id="stakeholders" className="border-t-2 border-[#23211E] bg-[#F3EFE6]">
        <div className="max-w-6xl mx-auto px-6 py-14 space-y-8">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#23211E] tracking-tight">
            Click a client to inspect their priorities
          </h2>

          {/* 4 Layered Colored Passport ID Cards with Metallic Paperclips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {personas.map((persona, idx) => {
              const isSelected = selectedPersona?.id === persona.id;
              const coverColors = [
                'bg-[#355E4B]',
                'bg-[#B8AA92]',
                'bg-[#C88248]',
                'bg-[#3B68A8]',
              ];
              return (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => {
                    setSelectedPersonaId(persona.id);
                    setPreviewEmotion(null);
                  }}
                  className={`cursor-pointer relative text-left rounded-xs border-2 border-[#23211E] p-1.5 ${
                    coverColors[idx % coverColors.length]
                  } transition-all ${
                    isSelected
                      ? 'shadow-[4px_5px_0_0_#23211E] -translate-y-1'
                      : 'shadow-[2px_3px_0_0_rgba(35,33,30,0.2)] hover:-translate-y-0.5'
                  }`}
                >
                  {/* Silver SVG Paperclip */}
                  <svg
                    viewBox="0 0 20 34"
                    className="absolute -top-3 right-4 w-4 h-7 pointer-events-none z-10"
                  >
                    <path
                      d="M6 26 L6 8 A4 4 0 0 1 14 8 L14 25 A3 3 0 0 1 8 25 L8 11"
                      fill="none"
                      stroke="#4B4F54"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Inner Lined Cream ID Card */}
                  <div className="rounded-xs border border-[#23211E]/50 bg-[#FAF6EC] p-3 flex items-center gap-3">
                    <div className="w-14 h-16 rounded-xs border border-[#23211E]/50 bg-white overflow-hidden shrink-0 flex items-center justify-center">
                      <ClientIllustration
                        roleType={persona.roleType}
                        emotion={persona.defaultEmotion}
                        size="sm"
                        showHeader={false}
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="text-xs font-extrabold text-[#23211E] truncate">
                        {persona.name}
                      </div>
                      <div className="h-px bg-[#23211E]/25 w-full" />
                      <div className="h-px bg-[#23211E]/20 w-4/5" />
                      <div className="h-px bg-[#23211E]/15 w-3/5" />
                      <div className="pt-0.5 flex justify-end">
                        <span className="px-1.5 py-0.5 rounded-xs border border-[#23211E]/50 bg-[#EDE4D3] font-mono text-[8px] font-bold uppercase text-[#23211E]">
                          PASSPORT
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Priority Inspection Drawer (Dark Left Panel + Open 2-Page Manila Folder with Tab) */}
          {selectedPersona && (
            <motion.div
              key={selectedPersona.id}
              initial={{ opacity: 0.4, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded-xs border-2 border-[#23211E] bg-[#26282C] overflow-hidden shadow-[6px_6px_0_0_rgba(35,33,30,0.25)]"
            >
              {/* Top Drawer Strip */}
              <div className="px-4 py-1.5 bg-[#1D1F22] border-b border-white/10 font-mono text-[10px] text-slate-300">
                Priority Inspection Drawer
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Left Dark Drawer Title Panel */}
                <div className="lg:col-span-3 p-6 flex flex-col justify-between border-b-2 lg:border-b-0 lg:border-r-2 border-[#23211E] text-[#FAF8F2]">
                  <div>
                    <h3 className="text-3xl font-extrabold leading-tight tracking-tight">
                      Priority Inspection Drawer
                    </h3>
                    <p className="text-xs text-slate-300 mt-3 leading-relaxed">
                      {selectedPersona.name} · {selectedPersona.designation}, {selectedPersona.company}
                    </p>
                  </div>
                  <div className="pt-4 font-mono text-[10px] text-emerald-400">
                    {selectedPersona.budget}
                  </div>
                </div>

                {/* Right Open Two-Page Manila Folder with Raised Folder Tab */}
                <div className="lg:col-span-9 p-4 pt-6 bg-[#2F3237]">
                  <div className="relative">
                    {/* Raised Manila Folder Tab */}
                    <div className="inline-block px-4 py-1 rounded-t-xs border-t-2 border-x-2 border-[#23211E] bg-[#C88B4B] font-mono text-[10px] font-bold text-[#23211E]">
                      {selectedPersona.industry}
                    </div>

                    <div className="p-3 bg-[#C88B4B] border-2 border-[#23211E] rounded-b-xs rounded-tr-xs">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FAF6EC] border border-[#23211E]/60 p-4">
                        {/* Left Page: Portrait + Emotions */}
                        <div className="border-b md:border-b-0 md:border-r border-[#23211E]/20 pb-4 md:pb-0 md:pr-4 flex flex-col items-center text-center space-y-3">
                          <ClientIllustration
                            roleType={selectedPersona.roleType}
                            emotion={activePersonaEmotion}
                            name={selectedPersona.name}
                            designation={selectedPersona.designation}
                            company={selectedPersona.company}
                            size="md"
                          />
                          <div className="flex flex-wrap justify-center gap-1">
                            {PREVIEW_EMOTIONS.slice(0, 6).map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => setPreviewEmotion(em)}
                                className={`cursor-pointer px-2 py-0.5 rounded-xs text-[10px] font-mono font-bold border transition-colors ${
                                  activePersonaEmotion === em
                                    ? 'bg-[#23211E] text-white border-[#23211E]'
                                    : 'bg-[#EDE4D3] text-[#23211E] border-[#23211E]/30 hover:border-[#23211E]'
                                }`}
                              >
                                {EMOTION_META[em].label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Right Page: Priorities & Sample Dialogue */}
                        <div className="space-y-3 text-xs">
                          <p className="text-[#23211E] leading-relaxed font-medium">
                            {selectedPersona.personality}
                          </p>
                          <div className="p-2.5 rounded-xs bg-[#F3EFE6] border border-[#23211E]/25">
                            <div className="font-mono font-bold text-[#23211E] mb-0.5">
                              Communication Style
                            </div>
                            <p className="text-[#4A463F]">
                              {selectedPersona.communicationStyle}
                            </p>
                          </div>
                          <div className="p-2.5 rounded-xs bg-[#F7E8D8] border border-[#9C5B2E]/40">
                            <div className="font-mono font-bold text-[#7A421D] mb-0.5">
                              Primary Concern
                            </div>
                            <p className="text-[#5C3114]">
                              {selectedPersona.hiddenConcerns[0]}
                            </p>
                          </div>
                          <div className="p-3 rounded-xs bg-[#1F2124] text-[#E6E1D6] font-mono text-[11px] italic">
                            {SAMPLE_DIALOGUES[selectedPersona.id] ||
                              selectedPersona.communicationStyle}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </section>

      {/* Footer CTA */}
      <footer className="border-t-2 border-[#23211E] bg-[#E3D8C5]">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xs bg-[#2E5E4E] border-2 border-[#23211E] text-white flex items-center justify-center shadow-[2px_2px_0_0_#23211E]">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-[#23211E]">Ready for Level 1?</h3>
              <p className="text-xs text-[#4A463F]">
                Open your Level Map and start your first client engagement.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xs bg-[#2E5E4E] border-2 border-[#23211E] text-[#FAF8F2] text-sm font-bold shadow-[3px_3px_0_0_#23211E] hover:bg-[#244B3E] shrink-0"
          >
            Enter Level Map
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </footer>
    </div>
  );
};
