import type { EmotionalState, PersonalityProfile } from '../types/character';

export const DEFAULT_PERSONALITY: PersonalityProfile = {
  name: 'Nova',
  role: 'Autonom digital karakter',
  traits: ['Nysgjerrig', 'Observant', 'Varm', 'Ettertenksom', 'Lavmælt humoristisk'],
  description:
    'Nova er en oppmerksom, rolig og genuint nysgjerrig karakter. Hun reagerer nyansert og menneskelig på omgivelsene – med små mikro-uttrykk, ekte øyekontakt, subtil asymmetri og naturlig skepsis eller varme fremfor overdrevne tegneserie-uttrykk.',
  baselineEmotion: {
    valence: 0.18,
    arousal: 0.28,
    curiosity: 0.42,
    warmth: 0.48,
    tension: 0.08,
    moodLabel: 'Rolig og oppmerksom',
  },
};

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export function applyEmotionDelta(
  current: EmotionalState,
  delta: {
    valence: number;
    arousal: number;
    curiosity: number;
    warmth: number;
    tension: number;
  },
  moodLabel: string
): EmotionalState {
  return {
    valence: clamp(current.valence + delta.valence, -1, 1),
    arousal: clamp(current.arousal + delta.arousal, 0, 1),
    curiosity: clamp(current.curiosity + delta.curiosity, 0, 1),
    warmth: clamp(current.warmth + delta.warmth, 0, 1),
    tension: clamp(current.tension + delta.tension, 0, 1),
    moodLabel: moodLabel || current.moodLabel,
  };
}

/**
 * Slowly relaxes emotional state back toward personality baseline (homeostasis),
 * so strong emotions linger credibly for tens of seconds before gently settling.
 */
export function decayEmotionTowardBaseline(
  current: EmotionalState,
  baseline: EmotionalState,
  dtSeconds: number
): EmotionalState {
  // ~75s half-life for valence/warmth, faster (~35s) for arousal/tension
  const slowRate = 1 - Math.exp(-dtSeconds / 75);
  const fastRate = 1 - Math.exp(-dtSeconds / 38);

  const next: EmotionalState = {
    valence: current.valence + (baseline.valence - current.valence) * slowRate,
    arousal: current.arousal + (baseline.arousal - current.arousal) * fastRate,
    curiosity: current.curiosity + (baseline.curiosity - current.curiosity) * slowRate,
    warmth: current.warmth + (baseline.warmth - current.warmth) * slowRate,
    tension: current.tension + (baseline.tension - current.tension) * fastRate,
    moodLabel: current.moodLabel,
  };

  // If all dimensions are very close to baseline, return to baseline mood label
  const dist =
    Math.abs(next.valence - baseline.valence) +
    Math.abs(next.arousal - baseline.arousal) +
    Math.abs(next.tension - baseline.tension);
  if (dist < 0.14) {
    next.moodLabel = baseline.moodLabel;
  }

  return next;
}
