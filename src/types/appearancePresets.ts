import { createDefaultAppearance, type CharacterAppearance } from './character';

export type GenderPreset = 'neutral' | 'female' | 'male';
export type AgePreset = 'baby' | 'child' | 'youth' | 'adult' | 'elder';
export type ContinentPreset = 'neutral' | 'european' | 'asian' | 'african';
export type StylePreset = 'natural' | 'cartoon';

export interface AppearancePresetSelection {
  gender: GenderPreset;
  age: AgePreset;
  continent: ContinentPreset;
  style: StylePreset;
}

export const DEFAULT_PRESET_SELECTION: AppearancePresetSelection = {
  gender: 'neutral',
  age: 'adult',
  continent: 'neutral',
  style: 'natural',
};

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

type AppearanceDelta = Partial<CharacterAppearance>;

const GENDER_DELTAS: Record<GenderPreset, AppearanceDelta> = {
  neutral: {},
  female: {
    genderTraits: -0.85,
    eyeSize: 0.12,
    eyeRoundness: 0.12,
    eyeCornerTilt: 0.22,
    noseSize: -0.1,
    noseWidth: -0.22,
    lipThickness: 0.28,
    philtrumDepth: 0.25,
    browSize: -0.15,
    earSize: -0.06,
    earProtrusion: -0.12,
  },
  male: {
    genderTraits: 0.85,
    eyeSize: -0.06,
    eyeRoundness: -0.22,
    noseSize: 0.12,
    noseWidth: 0.22,
    noseLength: 0.15,
    mouthWidth: 0.16,
    lipThickness: -0.14,
    browSize: 0.38,
    earSize: 0.08,
  },
};

const AGE_DELTAS: Record<AgePreset, AppearanceDelta> = {
  baby: {
    ageTraits: -1.0,
    eyeSize: 0.3,
    eyeRoundness: 0.5,
    eyeballSize: 0.14,
    noseSize: -0.24,
    noseLength: -0.7,
    mouthSize: -0.24,
    mouthWidth: -0.32,
    lipThickness: 0.15,
    browSize: -0.28,
    earProtrusion: 0.22,
  },
  child: {
    ageTraits: -0.82,
    eyeSize: 0.18,
    eyeRoundness: 0.3,
    eyeballSize: 0.08,
    noseSize: -0.16,
    noseLength: -0.5,
    mouthSize: -0.12,
    mouthWidth: -0.22,
    lipThickness: 0.08,
    browSize: -0.14,
    earSize: 0.04,
    earProtrusion: 0.18,
  },
  youth: {
    ageTraits: -0.32,
    eyeSize: 0.08,
    eyeRoundness: 0.12,
    eyeballSize: 0.04,
    noseSize: -0.05,
    noseLength: -0.12,
    lipThickness: 0.12,
    philtrumDepth: 0.18,
  },
  adult: {
    ageTraits: 0.35,
  },
  elder: {
    ageTraits: 1.0,
    eyeSize: -0.1,
    eyeRoundness: -0.32,
    eyeCornerTilt: -0.28,
    noseSize: 0.14,
    noseWidth: 0.18,
    noseLength: 0.35,
    mouthWidth: 0.1,
    lipThickness: -0.28,
    philtrumDepth: -0.18,
    browSize: 0.2,
    earSize: 0.26,
    earProtrusion: 0.14,
  },
};

const CONTINENT_DELTAS: Record<ContinentPreset, AppearanceDelta> = {
  neutral: {},
  european: {
    noseWidth: -0.28,
    noseLength: 0.2,
    lipThickness: -0.08,
    philtrumDepth: 0.18,
  },
  asian: {
    eyeRoundness: -0.45,
    eyeCornerTilt: 0.45,
    noseSize: -0.08,
    noseWidth: 0.16,
    noseLength: -0.3,
    mouthWidth: -0.1,
    lipThickness: 0.18,
    browSize: -0.08,
  },
  african: {
    eyeSize: 0.06,
    eyeRoundness: 0.16,
    eyeballSize: 0.04,
    noseSize: 0.14,
    noseWidth: 0.85,
    noseLength: -0.2,
    mouthSize: 0.12,
    mouthWidth: 0.16,
    lipThickness: 1.12,
    philtrumDepth: 0.35,
    earProtrusion: -0.08,
  },
};

const STYLE_DELTAS: Record<StylePreset, AppearanceDelta> = {
  natural: {},
  cartoon: {
    eyeSize: 0.52,
    eyeRoundness: 0.42,
    eyeballSize: 0.18,
    noseSize: -0.18,
    noseLength: -0.22,
    browSize: 0.16,
    earSize: 0.08,
    earProtrusion: 0.12,
  },
};

/**
 * Composes a complete CharacterAppearance by combining deltas from all 4 categories
 * (Gender + Age + Continent + Style) and clamping cleanly to valid slider ranges.
 */
export function composeAppearance(sel: AppearancePresetSelection): CharacterAppearance {
  const base = createDefaultAppearance();
  const layers = [
    GENDER_DELTAS[sel.gender],
    AGE_DELTAS[sel.age],
    CONTINENT_DELTAS[sel.continent],
    STYLE_DELTAS[sel.style],
  ];

  for (const d of layers) {
    if (d.genderTraits) base.genderTraits += d.genderTraits;
    if (d.ageTraits) base.ageTraits += d.ageTraits;
    if (d.eyeSize) base.eyeSize += d.eyeSize;
    if (d.eyeRoundness) base.eyeRoundness += d.eyeRoundness;
    if (d.eyeCornerTilt) base.eyeCornerTilt += d.eyeCornerTilt;
    if (d.eyeballSize) base.eyeballSize += d.eyeballSize;
    if (d.noseSize) base.noseSize += d.noseSize;
    if (d.noseWidth) base.noseWidth += d.noseWidth;
    if (d.noseLength) base.noseLength += d.noseLength;
    if (d.mouthSize) base.mouthSize += d.mouthSize;
    if (d.mouthWidth) base.mouthWidth += d.mouthWidth;
    if (d.lipThickness) base.lipThickness += d.lipThickness;
    if (d.philtrumDepth) base.philtrumDepth += d.philtrumDepth;
    if (d.browSize) base.browSize += d.browSize;
    if (d.earSize) base.earSize += d.earSize;
    if (d.earProtrusion) base.earProtrusion += d.earProtrusion;
  }

  return {
    genderTraits: clamp(base.genderTraits, -1, 1),
    ageTraits: clamp(base.ageTraits, -1, 1),
    eyeSize: clamp(base.eyeSize, 0.75, 1.85),
    eyeRoundness: clamp(base.eyeRoundness, -1, 1),
    eyeCornerTilt: clamp(base.eyeCornerTilt, -1, 1),
    eyeballSize: clamp(base.eyeballSize, 0.75, 1.45),
    noseSize: clamp(base.noseSize, 0.7, 1.35),
    noseWidth: clamp(base.noseWidth, -1, 1),
    noseLength: clamp(base.noseLength, -1, 1),
    mouthSize: clamp(base.mouthSize, 0.5, 1.45),
    mouthWidth: clamp(base.mouthWidth, -1, 1),
    lipThickness: clamp(base.lipThickness, 0.5, 2.4),
    philtrumDepth: clamp(base.philtrumDepth, -1, 1),
    browSize: clamp(base.browSize, 0.55, 1.85),
    earSize: clamp(base.earSize, 0.65, 1.55),
    earProtrusion: clamp(base.earProtrusion, -1, 1),
  };
}
