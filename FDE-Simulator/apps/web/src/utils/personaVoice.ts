import { PersonaRoleType } from '../types';

export interface PersonaVoiceConfig {
  pitch: number;
  rate: number;
  preferredNames: string[];
  fallbackGender: 'male' | 'female';
}

const VOICE_PROFILES: Record<PersonaRoleType, PersonaVoiceConfig> = {
  cto: {
    pitch: 0.86,
    rate: 1.04,
    preferredNames: ['Prabhat', 'Ravi', 'David', 'Daniel', 'Guy', 'Google UK English Male'],
    fallbackGender: 'male',
  },
  business_owner: {
    pitch: 1.12,
    rate: 1.05,
    preferredNames: ['Neerja', 'Heera', 'Zira', 'Aria', 'Samantha', 'Google UK English Female'],
    fallbackGender: 'female',
  },
  operations_manager: {
    pitch: 0.96,
    rate: 0.95,
    preferredNames: ['Mark', 'George', 'Ryan', 'Christopher', 'Alex', 'Google US English'],
    fallbackGender: 'male',
  },
  product_manager: {
    pitch: 1.2,
    rate: 1.12,
    preferredNames: ['Jenny', 'Hazel', 'Susan', 'Libby', 'Victoria', 'Google US English'],
    fallbackGender: 'female',
  },
};

export function selectPersonaVoice(
  roleType: PersonaRoleType,
  voices: SpeechSynthesisVoice[]
): { voice: SpeechSynthesisVoice | null; pitch: number; rate: number; label: string } {
  const profile = VOICE_PROFILES[roleType];
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  // 1. Match preferred voice name
  for (const name of profile.preferredNames) {
    const match = pool.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) {
      return {
        voice: match,
        pitch: profile.pitch,
        rate: profile.rate,
        label: match.name.replace(/Microsoft |Google /g, '').split(' - ')[0],
      };
    }
  }

  // 2. Fallback: pick distinct index per roleType so all 4 personas still get different voices when available
  const roleIndex: Record<PersonaRoleType, number> = {
    cto: 0,
    business_owner: 1,
    operations_manager: 2,
    product_manager: 3,
  };
  const fallbackVoice = pool.length > 0 ? pool[roleIndex[roleType] % pool.length] : null;

  return {
    voice: fallbackVoice,
    pitch: profile.pitch,
    rate: profile.rate,
    label: fallbackVoice
      ? fallbackVoice.name.replace(/Microsoft |Google /g, '').split(' - ')[0]
      : `${roleType} profile`,
  };
}
