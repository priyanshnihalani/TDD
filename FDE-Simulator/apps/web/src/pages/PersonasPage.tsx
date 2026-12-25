import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { ClientIllustration, EMOTION_META } from '../components/client/ClientIllustration';
import { EmotionState } from '../types';

const ALL_EMOTIONS = Object.keys(EMOTION_META) as EmotionState[];

export const PersonasPage: React.FC = () => {
  const { personas, progression, fetchInitialData } = useAppStore();
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionState>('neutral');

  useEffect(() => {
    if (personas.length === 0) fetchInitialData();
  }, [fetchInitialData, personas.length]);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-5 border-b-2 border-[#23211E]">
        <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#9C5B2E]">
          STAKEHOLDERS · 4 PERSONAS × 12 EMOTIONS
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#23211E] mt-1">
          Client Personas &amp; Emotion System
        </h1>
        <p className="text-sm text-[#4A463F] mt-1">
          Each stakeholder maintains consistent objectives, technical literacy, and hidden concerns. Preview all 12 emotional states below.
        </p>
      </div>

      {/* Emotion Preview Switcher */}
      <div className="card-tactile p-4 bg-[#E3D8C5]">
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#23211E] mb-2.5">
          Preview Emotion State (12 states)
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_EMOTIONS.map((emotion) => (
            <button
              key={emotion}
              type="button"
              onClick={() => setSelectedEmotion(emotion)}
              className={`cursor-pointer px-3 py-1.5 rounded-xs font-mono text-xs font-bold border-2 border-[#23211E] active:translate-y-[1px] transition-all ${
                selectedEmotion === emotion
                  ? 'bg-[#2E5E4E] text-[#FAF8F2] shadow-none translate-y-[1px]'
                  : 'bg-[#FAF6EC] text-[#23211E] shadow-[2px_2px_0_0_#23211E] hover:bg-white'
              }`}
            >
              {EMOTION_META[emotion].label}
            </button>
          ))}
        </div>
      </div>

      {/* Layered Passport Persona Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {personas.map((persona, pIdx) => {
          const isUnlocked =
            !progression ||
            progression.unlockAllMode ||
            progression.unlockedPersonaIds.includes(persona.id);
          const reqLevel =
            persona.roleType === 'business_owner'
              ? 'Level 1'
              : persona.roleType === 'cto'
              ? 'Level 3'
              : 'Level 2';
          const coverColors = [
            'bg-[#355E4B]',
            'bg-[#B8AA92]',
            'bg-[#C88248]',
            'bg-[#3B68A8]',
          ];
          return (
          <div
            key={persona.id}
            className={`relative rounded-xs border-2 border-[#23211E] p-2 shadow-[4px_5px_0_0_rgba(35,33,30,0.2)] ${
              coverColors[pIdx % coverColors.length]
            }`}
          >
            {/* Silver Paperclip */}
            <svg
              viewBox="0 0 20 34"
              className="absolute -top-3 right-5 w-4 h-7 pointer-events-none z-10"
            >
              <path
                d="M6 26 L6 8 A4 4 0 0 1 14 8 L14 25 A3 3 0 0 1 8 25 L8 11"
                fill="none"
                stroke="#4B4F54"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <div className="rounded-xs border border-[#23211E]/50 bg-[#FAF6EC] p-5 flex flex-col sm:flex-row items-start gap-5 h-full">
            <div className="w-full sm:w-44 shrink-0 flex justify-center">
              <ClientIllustration
                roleType={persona.roleType}
                emotion={selectedEmotion}
                name={persona.name}
                designation={persona.designation}
                company={persona.company}
                size="md"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-3 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {!isUnlocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-[#DCD7CC] text-[#6E6A61] font-medium">
                    <Lock className="w-3 h-3" />
                    Unlocks at {reqLevel}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-md bg-[#F7F5EF] border border-[#DCD7CC] text-[#22252A] font-medium">
                  Tech Literacy: {persona.technicalLevel}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-[#B7CBDD]/35 border border-[#B7CBDD] text-[#22252A] font-medium">
                  {persona.budget}
                </span>
              </div>

              <p className="text-[#5C5952] leading-relaxed">{persona.personality}</p>

              <div>
                <div className="font-semibold text-[#22252A] mb-1">Business Objectives</div>
                <ul className="list-disc pl-4 space-y-1 text-[#5C5952]">
                  {persona.businessObjectives.map((obj, idx) => (
                    <li key={idx}>{obj}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-[#22252A] mb-1">Communication Style</div>
                <p className="text-[#5C5952] leading-relaxed">{persona.communicationStyle}</p>
              </div>
            </div>
          </div>
          </div>
          );
        })}
      </div>
    </div>
  );
};
