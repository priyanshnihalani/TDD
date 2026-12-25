import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EmotionState, PersonaRoleType } from '../../types';

export type CharacterInteractionState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'celebrating'
  | 'challenging';

interface ClientIllustrationProps {
  roleType: PersonaRoleType;
  emotion: EmotionState;
  name?: string;
  designation?: string;
  company?: string;
  size?: 'sm' | 'md' | 'lg';
  showHeader?: boolean;
  interactionState?: CharacterInteractionState;
  reactionDelta?: number | null;
}

export const EMOTION_META: Record<
  EmotionState,
  { label: string; badgeClass: string; ringColor: string; backdropTint: string }
> = {
  happy: {
    label: 'Happy',
    badgeClass: 'bg-[#C5D96A]/35 text-[#22252A] border-[#A8B6A0]',
    ringColor: '#A8B6A0',
    backdropTint: '#F4F7E9',
  },
  impressed: {
    label: 'Impressed',
    badgeClass: 'bg-[#C5D96A]/45 text-[#22252A] border-[#8FA842]',
    ringColor: '#C5D96A',
    backdropTint: '#F2F6E4',
  },
  relieved: {
    label: 'Relieved',
    badgeClass: 'bg-[#A8B6A0]/30 text-[#22252A] border-[#A8B6A0]',
    ringColor: '#A8B6A0',
    backdropTint: '#EFF4EE',
  },
  confident: {
    label: 'Confident',
    badgeClass: 'bg-[#B7CBDD]/40 text-[#22252A] border-[#8AA6BF]',
    ringColor: '#B7CBDD',
    backdropTint: '#EEF3F7',
  },
  surprised: {
    label: 'Surprised',
    badgeClass: 'bg-[#D7AE78]/30 text-[#22252A] border-[#D7AE78]',
    ringColor: '#D7AE78',
    backdropTint: '#F8F2E7',
  },
  neutral: {
    label: 'Neutral',
    badgeClass: 'bg-[#F7F5EF] text-[#34495E] border-[#DCD7CC]',
    ringColor: '#DCD7CC',
    backdropTint: '#F7F5EF',
  },
  skeptical: {
    label: 'Skeptical',
    badgeClass: 'bg-[#34495E]/10 text-[#34495E] border-[#34495E]/30',
    ringColor: '#34495E',
    backdropTint: '#ECEFF2',
  },
  concerned: {
    label: 'Concerned',
    badgeClass: 'bg-[#D7AE78]/25 text-[#22252A] border-[#D7AE78]',
    ringColor: '#D7AE78',
    backdropTint: '#F5EFE6',
  },
  confused: {
    label: 'Confused',
    badgeClass: 'bg-[#D7AE78]/20 text-[#34495E] border-[#D7AE78]',
    ringColor: '#D7AE78',
    backdropTint: '#F4F1EA',
  },
  disappointed: {
    label: 'Disappointed',
    badgeClass: 'bg-[#34495E]/15 text-[#22252A] border-[#34495E]/30',
    ringColor: '#6E7A85',
    backdropTint: '#EAECEF',
  },
  frustrated: {
    label: 'Frustrated',
    badgeClass: 'bg-[#D7AE78]/40 text-[#7A2E1D] border-[#C97A57]',
    ringColor: '#C97A57',
    backdropTint: '#F7EBE6',
  },
  angry: {
    label: 'Angry',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    ringColor: '#B94A3E',
    backdropTint: '#F6E6E4',
  },
};

const PERSONA_PALETTE: Record<
  PersonaRoleType,
  {
    skin: string;
    skinShadow: string;
    hair: string;
    outfit: string;
    outfitAccent: string;
  }
> = {
  cto: {
    skin: '#E2B48D',
    skinShadow: '#C9966E',
    hair: '#22252A',
    outfit: '#34495E',
    outfitAccent: '#B7CBDD',
  },
  business_owner: {
    skin: '#D69E74',
    skinShadow: '#BC8359',
    hair: '#22252A',
    outfit: '#22252A',
    outfitAccent: '#D7AE78',
  },
  operations_manager: {
    skin: '#D9A57E',
    skinShadow: '#BF8760',
    hair: '#34495E',
    outfit: '#6E8268',
    outfitAccent: '#F7F5EF',
  },
  product_manager: {
    skin: '#F1C7A8',
    skinShadow: '#D7A483',
    hair: '#4A3A31',
    outfit: '#34495E',
    outfitAccent: '#C5D96A',
  },
};

function getHeadTransform(
  emotion: EmotionState,
  interactionState: CharacterInteractionState
): { rotate: number; y: number; scale: number } {
  if (interactionState === 'celebrating') return { rotate: -2, y: -4, scale: 1.03 };
  if (interactionState === 'challenging') return { rotate: 3, y: 2, scale: 0.99 };
  if (interactionState === 'listening') return { rotate: 3, y: 1, scale: 1.01 };
  if (interactionState === 'thinking') return { rotate: -4, y: -1, scale: 1 };

  switch (emotion) {
    case 'skeptical':
      return { rotate: -3, y: 0, scale: 1 };
    case 'confused':
      return { rotate: 5, y: 1, scale: 1 };
    case 'angry':
    case 'frustrated':
      return { rotate: -2, y: 2, scale: 1 };
    case 'impressed':
    case 'surprised':
      return { rotate: 0, y: -2, scale: 1.02 };
    case 'disappointed':
      return { rotate: 2, y: 3, scale: 1 };
    case 'confident':
      return { rotate: 0, y: -1, scale: 1 };
    default:
      return { rotate: 0, y: 0, scale: 1 };
  }
}

export const ClientIllustration: React.FC<ClientIllustrationProps> = ({
  roleType,
  emotion,
  name,
  designation,
  company,
  size = 'lg',
  showHeader = true,
  interactionState = 'idle',
  reactionDelta = null,
}) => {
  const palette = PERSONA_PALETTE[roleType];
  const meta = EMOTION_META[emotion];
  const headPose = getHeadTransform(emotion, interactionState);
  const uid = useId().replace(/:/g, '');
  const bodyFilterId = `cutoutBody-${uid}`;
  const headFilterId = `cutoutHead-${uid}`;
  const skinGradId = `skinGrad-${uid}`;
  const hairGradId = `hairGrad-${uid}`;
  const outfitGradId = `outfitGrad-${uid}`;

  const [blinking, setBlinking] = useState(false);
  useEffect(() => {
    const interval = setInterval(() => {
      setBlinking(true);
      const t = setTimeout(() => setBlinking(false), 140);
      return () => clearTimeout(t);
    }, 3600);
    return () => clearInterval(interval);
  }, []);

  const dims =
    size === 'sm' ? 'w-20 h-20' : size === 'md' ? 'w-32 h-32' : 'w-44 h-44';

  const containerAnimate =
    interactionState === 'celebrating' || emotion === 'impressed' || emotion === 'happy'
      ? { y: [0, -3, 0], scale: 1.01 }
      : interactionState === 'challenging' || emotion === 'angry' || emotion === 'frustrated'
      ? { x: [0, -2, 2, 0], y: 0 }
      : { y: [0, -1.5, 0], scale: 1 };

  const containerTransition =
    interactionState === 'challenging' || emotion === 'angry'
      ? { duration: 0.5, ease: 'easeInOut' as const }
      : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <div className="flex flex-col items-center text-center relative">
      <motion.div
        animate={containerAnimate}
        transition={containerTransition}
        className={`relative ${dims} flex items-center justify-center`}
      >
        <motion.div
          className="absolute inset-0 rounded-2xl border-2 opacity-60"
          animate={{ borderColor: meta.ringColor, backgroundColor: meta.backdropTint }}
          transition={{ duration: 0.4 }}
        />

        <AnimatePresence>
          {typeof reactionDelta === 'number' && reactionDelta !== 0 && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.8 }}
              animate={{ opacity: 1, y: -6, scale: 1 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
              className={`absolute -top-2 -right-2 z-10 px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shadow-sm border ${
                reactionDelta > 0
                  ? 'bg-[#C5D96A] text-[#22252A] border-[#8FA842]'
                  : 'bg-[#D7AE78] text-[#22252A] border-[#B4854E]'
              }`}
            >
              {reactionDelta > 0 ? `+${reactionDelta}` : reactionDelta}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {(interactionState === 'listening' || interactionState === 'thinking') && (
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              className="absolute -bottom-1.5 z-10 px-2.5 py-0.5 rounded-full bg-[#22252A] text-[#F7F5EF] font-mono text-[10px] shadow-sm"
            >
              {interactionState === 'thinking' ? 'Thinking...' : 'Listening...'}
            </motion.div>
          )}
        </AnimatePresence>

        <svg
          viewBox="0 0 200 200"
          className="relative w-full h-full rounded-2xl overflow-hidden"
          role="img"
          aria-label={`${name || roleType} looking ${emotion}`}
        >
          <defs>
            {/* 3D Paper-Cutout Layered Drop Shadows + Volumetric Skin/Hair/Fabric Gradients */}
            <filter id={bodyFilterId} x="-15%" y="-15%" width="135%" height="135%">
              <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#22252A" floodOpacity="0.16" />
            </filter>
            <filter id={headFilterId} x="-15%" y="-15%" width="135%" height="135%">
              <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#22252A" floodOpacity="0.18" />
            </filter>
            <radialGradient id={skinGradId} cx="48%" cy="40%" r="58%">
              <stop offset="0%" stopColor={palette.skin} />
              <stop offset="72%" stopColor={palette.skin} />
              <stop offset="100%" stopColor={palette.skinShadow} />
            </radialGradient>
            <linearGradient id={hairGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.hair} stopOpacity="0.92" />
              <stop offset="100%" stopColor={palette.hair} />
            </linearGradient>
            <linearGradient id={outfitGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.outfit} />
              <stop offset="100%" stopColor="#1A1C20" stopOpacity="0.88" />
            </linearGradient>
          </defs>

          {/* Emotion-Reactive Paper Backdrop */}
          <rect width="200" height="200" fill={meta.backdropTint} />
          <circle cx="100" cy="108" r="76" fill="#FFFFFF" opacity="0.85" filter={`url(#${bodyFilterId})`} />

          {/* Celebratory Sparkles */}
          {(interactionState === 'celebrating' || emotion === 'impressed' || emotion === 'happy') && (
            <motion.g
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: [0.9, 1.1, 1], opacity: 1 }}
              transition={{ duration: 0.45 }}
            >
              <path
                d="M36 48 L39 55 L46 58 L39 61 L36 68 L33 61 L26 58 L33 55 Z"
                fill="#C5D96A"
                stroke="#22252A"
                strokeWidth="0.8"
              />
              <path
                d="M164 44 L166 49 L171 51 L166 53 L164 58 L162 53 L157 51 L162 49 Z"
                fill="#D7AE78"
              />
            </motion.g>
          )}

          {/* Tailored Layered Clothing & Breathing Shoulders */}
          <motion.g
            filter={`url(#${bodyFilterId})`}
            animate={{
              y: emotion === 'skeptical' ? 1.5 : emotion === 'impressed' ? -1.5 : 0,
              rotate: emotion === 'skeptical' ? -1.5 : emotion === 'confident' ? 1 : 0,
            }}
            transition={{ type: 'spring', stiffness: 180, damping: 20 }}
            style={{ transformOrigin: '100px 180px' }}
          >
            {/* Base Shoulders & Jacket Silhouette with Volumetric Gradient */}
            <path
              d="M28 200 C30 162, 50 144, 84 139 L100 144 L116 139 C150 144, 170 162, 172 200 Z"
              fill={`url(#${outfitGradId})`}
            />
            {/* Subtle Shoulder Seam Shading */}
            <path
              d="M42 162 Q58 148 82 142"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              opacity="0.16"
            />
            <path
              d="M158 162 Q142 148 118 142"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              opacity="0.16"
            />

            {roleType === 'cto' && (
              <>
                {/* Crisp Dress Shirt + True Tailored Jacket Lapels + Tie */}
                <path d="M84 139 L100 186 L116 139 Z" fill="#F7F5EF" />
                <path d="M84 139 L94 150 L100 144 Z" fill="#E5E1D8" />
                <path d="M116 139 L106 150 L100 144 Z" fill="#E5E1D8" />
                <path d="M97 146 L103 146 L104 184 L100 190 L96 184 Z" fill="#215294" />
                <path d="M84 139 L74 156 L81 160 L78 168 L100 190 L86 144 Z" fill="#263545" />
                <path d="M116 139 L126 156 L119 160 L122 168 L100 190 L114 144 Z" fill="#263545" />
                <rect x="128" y="172" width="13" height="4.5" rx="1" fill="#F7F5EF" opacity="0.9" />
              </>
            )}

            {roleType === 'business_owner' && (
              <>
                {/* Tailored Blazer with Attached Collar Lapels + Cream Blouse + Minimal Pendant */}
                <path d="M83 139 L100 184 L117 139 Z" fill="#FAF6EC" />
                <path d="M83 139 L73 157 L80 161 L77 169 L100 188 L85 144 Z" fill="#32353B" />
                <path d="M117 139 L127 157 L120 161 L123 169 L100 188 L115 144 Z" fill="#32353B" />
                <path d="M88 143 Q100 160 112 143" fill="none" stroke="#C88B4B" strokeWidth="1.2" />
                <circle cx="100" cy="153.5" r="2.4" fill="#C88B4B" />
              </>
            )}

            {roleType === 'operations_manager' && (
              <>
                {/* Crisp Collared Shirt + Ops Vest + Chest Pocket & Pen */}
                <path d="M83 139 L100 176 L117 139 Z" fill="#FFFFFF" />
                <path d="M83 139 L93 152 L100 146 Z" fill="#E2E8F0" />
                <path d="M117 139 L107 152 L100 146 Z" fill="#E2E8F0" />
                <path d="M83 139 L75 154 L99 182 L86 144 Z" fill="#5A6C55" />
                <path d="M117 139 L125 154 L101 182 L114 144 Z" fill="#5A6C55" />
                <rect x="122" y="168" width="16" height="20" rx="2" fill="#5A6C55" stroke="#FFFFFF" strokeWidth="1" opacity="0.95" />
                <line x1="126" y1="162" x2="126" y2="171" stroke="#C88B4B" strokeWidth="2.4" strokeLinecap="round" />
              </>
            )}

            {roleType === 'product_manager' && (
              <>
                {/* Structured Knitwear Under Tailored Blazer */}
                <path d="M82 139 Q100 162 118 139 L115 190 L85 190 Z" fill={palette.outfitAccent} />
                <path d="M83 140 Q100 156 117 140" fill="none" stroke="#FAF6EC" strokeWidth="2" />
                <path d="M82 139 L73 157 L85 190 L85 144 Z" fill="#263545" />
                <path d="M118 139 L127 157 L115 190 L115 144 Z" fill="#263545" />
              </>
            )}
          </motion.g>

          {/* 3D Paper-Cutout Animated Head */}
          <motion.g
            filter={`url(#${headFilterId})`}
            animate={{ rotate: headPose.rotate, y: headPose.y, scale: headPose.scale }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            style={{ transformOrigin: '100px 120px' }}
          >
            {/* Anatomical Neck + Under-Chin Shadow */}
            <path d="M88 118 L88 142 Q100 147 112 142 L112 118 Z" fill={palette.skinShadow} />
            <ellipse cx="100" cy="131" rx="12" ry="4.5" fill="#22252A" opacity="0.14" />

            {roleType === 'business_owner' && (
              <path
                d="M57 92 C56 42, 144 42, 143 92 C145 124, 136 145, 123 148 L77 148 C64 145, 55 124, 57 92 Z"
                fill={`url(#${hairGradId})`}
              />
            )}
            {roleType === 'product_manager' && (
              <path
                d="M56 88 C55 39, 145 39, 144 88 C146 121, 138 142, 126 145 L74 145 C62 142, 54 121, 56 88 Z"
                fill={`url(#${hairGradId})`}
              />
            )}

            {/* Natural Ears Tucked Smoothly Against Jawline */}
            <g>
              <ellipse cx="65.5" cy="95" rx="4.8" ry="8" fill={palette.skinShadow} />
              <path d="M64.5 91.5 Q62.8 95 65 98.5" fill="none" stroke="#22252A" strokeWidth="0.9" opacity="0.25" />
              <ellipse cx="134.5" cy="95" rx="4.8" ry="8" fill={palette.skinShadow} />
              <path d="M135.5 91.5 Q137.2 95 135 98.5" fill="none" stroke="#22252A" strokeWidth="0.9" opacity="0.25" />
            </g>

            {/* Sculpted Human Face & Jawline with Volumetric Skin Gradient */}
            <path
              d="M67 78 C67 52, 133 52, 133 78 C134 97, 130 115, 118 124 C111 130, 105 133, 100 133 C95 133, 89 130, 82 124 C70 115, 66 97, 67 78 Z"
              fill={`url(#${skinGradId})`}
            />

            {/* Soft Warm Cheek Shading & Subtle Smile Creases */}
            <ellipse cx="78" cy="103" rx="7" ry="3.8" fill="#D97A66" opacity="0.2" />
            <ellipse cx="122" cy="103" rx="7" ry="3.8" fill="#D97A66" opacity="0.2" />
            {(emotion === 'happy' || emotion === 'impressed' || emotion === 'relieved') && (
              <g stroke={palette.skinShadow} strokeWidth="1" fill="none" opacity="0.45">
                <path d="M82 108 Q85 112 85 116" />
                <path d="M118 108 Q115 112 115 116" />
              </g>
            )}

            {/* Micro-expression Forehead & Brow Furrows */}
            {(emotion === 'angry' || emotion === 'frustrated' || emotion === 'concerned') && (
              <g stroke={palette.skinShadow} strokeWidth="1.2" strokeLinecap="round" opacity="0.7">
                <line x1="97" y1="74" x2="97" y2="80" />
                <line x1="103" y1="74" x2="103" y2="80" />
              </g>
            )}
            {(emotion === 'surprised' || emotion === 'impressed') && (
              <g stroke={palette.skinShadow} strokeWidth="1" strokeLinecap="round" fill="none" opacity="0.45">
                <path d="M84 66 Q100 63 116 66" />
              </g>
            )}

            {/* Natural Layered Hairstyles + Highlight Strands (No Temple Gaps) */}
            {roleType === 'cto' && (
              <g>
                <path
                  d="M64 88 C62 45, 138 45, 136 88 C132 64, 116 57, 98 59 C80 61, 68 69, 64 88 Z"
                  fill={`url(#${hairGradId})`}
                />
                <path d="M78 56 Q100 50 122 57" fill="none" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.14" strokeLinecap="round" />
                <path d="M64 78 L66 91 L68.5 84 Z" fill={palette.hair} />
                <path d="M136 78 L134 91 L131.5 84 Z" fill={palette.hair} />
              </g>
            )}
            {roleType === 'business_owner' && (
              <g>
                <path
                  d="M64 88 C61 44, 139 44, 136 88 C127 65, 110 59, 96 64 C80 67, 68 74, 64 88 Z"
                  fill={`url(#${hairGradId})`}
                />
                <path d="M76 54 Q102 48 124 56" fill="none" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.14" strokeLinecap="round" />
              </g>
            )}
            {roleType === 'operations_manager' && (
              <g>
                <path
                  d="M64 87 C63 45, 137 45, 136 87 C126 61, 74 61, 64 87 Z"
                  fill={`url(#${hairGradId})`}
                />
                <path d="M80 54 Q100 49 120 54" fill="none" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.14" strokeLinecap="round" />
                <path d="M64.5 76 L66 90 L68.5 82 Z" fill={palette.hair} />
                <path d="M135.5 76 L134 90 L131.5 82 Z" fill={palette.hair} />
              </g>
            )}
            {roleType === 'product_manager' && (
              <g>
                <path
                  d="M64 87 C62 42, 138 42, 136 87 C124 58, 100 56, 76 68 Z"
                  fill={`url(#${hairGradId})`}
                />
                <path d="M77 52 Q103 47 125 56" fill="none" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.16" strokeLinecap="round" />
              </g>
            )}

            <Eyebrows emotion={emotion} />
            <Eyes
              emotion={emotion}
              blinking={blinking}
              gazeDown={interactionState === 'listening'}
            />

            {roleType === 'cto' && (
              <g fill="none">
                <line x1="66" y1="87" x2="72" y2="87" stroke="#22252A" strokeWidth="1.8" />
                <line x1="128" y1="87" x2="134" y2="87" stroke="#22252A" strokeWidth="1.8" />
                <rect x="72" y="82" width="22" height="14" rx="4" stroke="#22252A" strokeWidth="2" fill="#FFFFFF" fillOpacity="0.08" />
                <rect x="106" y="82" width="22" height="14" rx="4" stroke="#22252A" strokeWidth="2" fill="#FFFFFF" fillOpacity="0.08" />
                <path d="M75 85 L81 93" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.28" strokeLinecap="round" />
                <path d="M109 85 L115 93" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.28" strokeLinecap="round" />
                <line x1="94" y1="88" x2="106" y2="88" stroke="#22252A" strokeWidth="2" />
              </g>
            )}
            {roleType === 'operations_manager' && (
              <g fill="none">
                <line x1="66" y1="88" x2="73" y2="88" stroke="#34495E" strokeWidth="1.6" />
                <line x1="127" y1="88" x2="134" y2="88" stroke="#34495E" strokeWidth="1.6" />
                <circle cx="83" cy="89" r="10" stroke="#34495E" strokeWidth="1.8" fill="#FFFFFF" fillOpacity="0.08" />
                <circle cx="117" cy="89" r="10" stroke="#34495E" strokeWidth="1.8" fill="#FFFFFF" fillOpacity="0.08" />
                <path d="M77 85 L82 92" stroke="#FFFFFF" strokeWidth="1" opacity="0.26" strokeLinecap="round" />
                <path d="M111 85 L116 92" stroke="#FFFFFF" strokeWidth="1" opacity="0.26" strokeLinecap="round" />
                <line x1="93" y1="89" x2="107" y2="89" stroke="#34495E" strokeWidth="1.8" />
              </g>
            )}

            {/* Natural Curved Nose Bridge & Tip */}
            <path
              d="M100 84 C99.5 93, 96.5 97.5, 97.5 100.5 C98.5 102.5, 102 102.5, 103 100.5"
              fill="none"
              stroke={palette.skinShadow}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M96.5 101 Q100 103.5 103.5 101"
              fill="none"
              stroke="#22252A"
              strokeWidth="0.9"
              opacity="0.22"
              strokeLinecap="round"
            />

            <Mouth emotion={emotion} />

            {(emotion === 'concerned' || emotion === 'frustrated') && (
              <path
                d="M142 66 C145 71, 145 75, 142 75 C139 75, 139 71, 142 66 Z"
                fill="#B7CBDD"
              />
            )}
          </motion.g>

        </svg>
      </motion.div>

      {showHeader && (
        <div className="mt-3 space-y-1">
          {name && <div className="text-sm font-semibold text-[#22252A]">{name}</div>}
          {(designation || company) && (
            <div className="text-xs text-[#6E6A61]">
              {designation}
              {company ? ` · ${company}` : ''}
            </div>
          )}
          <div className="pt-1">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase tracking-wider font-medium border ${meta.badgeClass}`}
            >
              {meta.label}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

const Eyebrows: React.FC<{ emotion: EmotionState }> = ({ emotion }) => {
  switch (emotion) {
    case 'angry':
      return (
        <g stroke="#22252A" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M74 74 Q83 76 91 80" />
          <path d="M126 74 Q117 76 109 80" />
        </g>
      );
    case 'frustrated':
      return (
        <g stroke="#22252A" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M74 76 Q83 76 91 79" />
          <path d="M126 76 Q117 76 109 79" />
        </g>
      );
    case 'skeptical':
      return (
        <g stroke="#22252A" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M74 77 Q82 75.5 91 77" />
          <path d="M109 76 Q118 70 127 75" />
        </g>
      );
    case 'confused':
      return (
        <g stroke="#22252A" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M74 75 Q82 70 91 75" />
          <path d="M109 78 Q117 76 126 75" />
        </g>
      );
    case 'concerned':
    case 'disappointed':
      return (
        <g stroke="#22252A" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M74 79 Q82 77 91 74.5" />
          <path d="M126 79 Q118 77 109 74.5" />
        </g>
      );
    case 'surprised':
    case 'impressed':
      return (
        <g stroke="#22252A" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M74 74 Q82 68 91 74" />
          <path d="M109 74 Q118 68 126 74" />
        </g>
      );
    default:
      return (
        <g stroke="#22252A" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M74 76.5 Q82 73.5 91 76" />
          <path d="M109 76 Q118 73.5 126 76.5" />
        </g>
      );
  }
};

const Eyes: React.FC<{ emotion: EmotionState; blinking: boolean; gazeDown: boolean }> = ({
  emotion,
  blinking,
  gazeDown,
}) => {
  if (blinking) {
    return (
      <g stroke="#22252A" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M76 89 Q83 91 90 89" />
        <path d="M110 89 Q117 91 124 89" />
      </g>
    );
  }
  if (emotion === 'happy' || emotion === 'relieved') {
    return (
      <g stroke="#22252A" strokeWidth="2.3" strokeLinecap="round" fill="none">
        <path d="M76 89 Q83 83 90 89" />
        <path d="M110 89 Q117 83 124 89" />
      </g>
    );
  }
  if (emotion === 'surprised') {
    return (
      <g>
        <ellipse cx="83" cy="88" rx="6.5" ry="5.5" fill="#FFFFFF" stroke="#22252A" strokeWidth="1.3" />
        <ellipse cx="117" cy="88" rx="6.5" ry="5.5" fill="#FFFFFF" stroke="#22252A" strokeWidth="1.3" />
        <circle cx="83" cy="88" r="3.2" fill="#3B2A22" />
        <circle cx="117" cy="88" r="3.2" fill="#3B2A22" />
        <circle cx="83" cy="88" r="1.6" fill="#18181B" />
        <circle cx="117" cy="88" r="1.6" fill="#18181B" />
        <circle cx="84.2" cy="86.6" r="1.1" fill="#FFFFFF" />
        <circle cx="118.2" cy="86.6" r="1.1" fill="#FFFFFF" />
      </g>
    );
  }
  if (emotion === 'skeptical' || emotion === 'disappointed') {
    const gx = emotion === 'skeptical' ? 1.4 : 0;
    const gy = emotion === 'disappointed' ? 1.1 : 0;
    return (
      <g>
        <ellipse cx="83" cy="89.5" rx="5.8" ry="3" fill="#FFFFFF" />
        <ellipse cx="117" cy="89.5" rx="5.8" ry="3" fill="#FFFFFF" />
        <circle cx={83 + gx} cy={89.5 + gy} r="2.4" fill="#3B2A22" />
        <circle cx={117 + gx} cy={89.5 + gy} r="2.4" fill="#3B2A22" />
        <circle cx={83 + gx} cy={89.5 + gy} r="1.2" fill="#18181B" />
        <circle cx={117 + gx} cy={89.5 + gy} r="1.2" fill="#18181B" />
        <path d="M76.5 87.5 L89.5 87.5" stroke="#22252A" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M110.5 87.5 L123.5 87.5" stroke="#22252A" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    );
  }
  const dx = emotion === 'confused' ? -1.2 : 0;
  const dy = gazeDown ? 1.3 : emotion === 'confused' ? -0.6 : 0;
  return (
    <g>
      <ellipse cx="83" cy={89 + dy} rx="5.8" ry="3.7" fill="#FFFFFF" />
      <ellipse cx="117" cy={89 + dy} rx="5.8" ry="3.7" fill="#FFFFFF" />
      <circle cx={83 + dx} cy={89 + dy} r="2.8" fill="#3B2A22" />
      <circle cx={117 + dx} cy={89 + dy} r="2.8" fill="#3B2A22" />
      <circle cx={83 + dx} cy={89 + dy} r="1.45" fill="#18181B" />
      <circle cx={117 + dx} cy={89 + dy} r="1.45" fill="#18181B" />
      <circle cx={84 + dx} cy={87.8 + dy} r="0.95" fill="#FFFFFF" />
      <circle cx={118 + dx} cy={87.8 + dy} r="0.95" fill="#FFFFFF" />
      <path d={`M77 ${87.2 + dy} Q83 ${84.3 + dy} 89 ${87.2 + dy}`} fill="none" stroke="#22252A" strokeWidth="1.5" strokeLinecap="round" />
      <path d={`M111 ${87.2 + dy} Q117 ${84.3 + dy} 123 ${87.2 + dy}`} fill="none" stroke="#22252A" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
};

const Mouth: React.FC<{ emotion: EmotionState }> = ({ emotion }) => {
  switch (emotion) {
    case 'happy':
    case 'impressed':
      return (
        <g>
          <path
            d="M88 112 Q100 123 112 112 Z"
            fill="#FFFFFF"
            stroke="#9E564B"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M92 118.5 Q100 122 108 118.5" fill="none" stroke="#B86B5E" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 'confident':
    case 'relieved':
      return (
        <g>
          <path
            d="M90 113.5 Q96 111.5 100 113 Q104 111.5 110 113.5 Q100 119.5 90 113.5 Z"
            fill="#B86B5E"
            opacity="0.82"
          />
          <path
            d="M90 113.5 Q100 118 110 113.5"
            fill="none"
            stroke="#4A2722"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      );
    case 'surprised':
      return <ellipse cx="100" cy="115" rx="4" ry="4.8" fill="#7A3E36" stroke="#B86B5E" strokeWidth="1.4" />;
    case 'angry':
      return (
        <g>
          <path
            d="M89 118 Q100 110.5 111 118"
            fill="none"
            stroke="#4A2722"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </g>
      );
    case 'frustrated':
    case 'disappointed':
    case 'concerned':
      return (
        <path
          d="M90 117 Q100 112.5 110 117"
          fill="none"
          stroke="#4A2722"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      );
    case 'skeptical':
      return (
        <path
          d="M91 115 Q100 114.5 109 112.5"
          fill="none"
          stroke="#4A2722"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      );
    case 'confused':
      return (
        <path
          d="M91 115 Q96 112.5 100 115 Q104 117.5 109 115"
          fill="none"
          stroke="#4A2722"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      );
    default:
      return (
        <g>
          <path
            d="M90 114 Q96 112 100 113.5 Q104 112 110 114 Q100 118.5 90 114 Z"
            fill="#B86B5E"
            opacity="0.78"
          />
          <path
            d="M90 114 Q100 115.8 110 114"
            fill="none"
            stroke="#4A2722"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
      );
  }
};
