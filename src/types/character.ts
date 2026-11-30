/**
 * Core types for the autonomous 3D character architecture.
 *
 * Designed around a modular RigPose hierarchy:
 * - Current prototype drives `eyes`, `eyelids`, `eyebrows`, `cheeks`, `lipsJaw`, and `head`.
 * - `body` is an extensible slot reserved for future torso, shoulders, arms, and hands modules.
 */

export interface EyeControls {
  /** Horizontal gaze: -1 (left) to +1 (right) */
  gazeX: number;
  /** Vertical gaze: -1 (down) to +1 (up) */
  gazeY: number;
}

export interface EyelidControls {
  /** Left eyelid closure: 0 (open) to 1 (closed) */
  blinkL: number;
  /** Right eyelid closure: 0 (open) to 1 (closed) */
  blinkR: number;
  /** Left eye widen (surprise/alert): 0 to 1 */
  wideL: number;
  /** Right eye widen: 0 to 1 */
  wideR: number;
  /** Left eye squint (skepticism/warm smile): 0 to 1 */
  squintL: number;
  /** Right eye squint: 0 to 1 */
  squintR: number;
}

export interface EyebrowControls {
  /** Inner brows raised (concern/curiosity/empathy): 0 to 1 */
  innerUp: number;
  /** Left outer brow raised (intrigue/surprise): 0 to 1 */
  outerUpL: number;
  /** Right outer brow raised: 0 to 1 */
  outerUpR: number;
  /** Left brow lowered/furrowed (focus/skepticism/anger): 0 to 1 */
  downL: number;
  /** Right brow lowered/furrowed: 0 to 1 */
  downR: number;
}

export interface CheekControls {
  /** Left cheek raise (genuine Duchenne smile): 0 to 1 */
  squintL: number;
  /** Right cheek raise: 0 to 1 */
  squintR: number;
  /** Cheeks puffed (exhale/playful/holding breath): 0 to 1 */
  puff: number;
  /** Subtle nose wrinkle / disdain / playful scrunch: 0 to 1 */
  noseSneer: number;
}

export interface LipsJawControls {
  /** Left mouth corner smile: 0 to 1 */
  smileL: number;
  /** Right mouth corner smile: 0 to 1 */
  smileR: number;
  /** Left mouth corner frown: 0 to 1 */
  frownL: number;
  /** Right mouth corner frown: 0 to 1 */
  frownR: number;
  /** Jaw opening (gasp/awe/speech-like reaction): 0 to 1 */
  jawOpen: number;
  /** Lip pucker (thinking/curious/ooh): 0 to 1 */
  pucker: number;
  /** Lip funnel (surprise/ooh): 0 to 1 */
  funnel: number;
  /** Lips pressed together (restraint/thoughtful/unease): 0 to 1 */
  press: number;
  /** Mouth corners stretched (tension/grimace): 0 to 1 */
  stretch: number;
  /** Subtle chin/lower lip shrug (doubt/hmm): 0 to 1 */
  shrugLower: number;
}

export interface HeadControls {
  /** Left/right head turn in degrees: -35 to +35 */
  yaw: number;
  /** Up/down head tilt in degrees: -25 to +25 */
  pitch: number;
  /** Sideways head tilt (ear to shoulder) in degrees: -22 to +22 */
  roll: number;
}

/**
 * Reserved extension interface for future full-body rig modules
 * (torso lean, shoulder shrug, arm gestures, hand poses).
 */
export interface BodyExtensionControls {
  torsoLean?: number;
  shoulderShrug?: number;
  chestBreathingScale?: number;
}

export interface FacialHeadPose {
  eyes: EyeControls;
  eyelids: EyelidControls;
  eyebrows: EyebrowControls;
  cheeks: CheekControls;
  lipsJaw: LipsJawControls;
  head: HeadControls;
  body?: BodyExtensionControls;
}

export type PartialFacialHeadPose = {
  eyes?: Partial<EyeControls>;
  eyelids?: Partial<EyelidControls>;
  eyebrows?: Partial<EyebrowControls>;
  cheeks?: Partial<CheekControls>;
  lipsJaw?: Partial<LipsJawControls>;
  head?: Partial<HeadControls>;
  body?: Partial<BodyExtensionControls>;
};

export interface EmotionalState {
  /** -1 (negative/distressed) to +1 (positive/delighted) */
  valence: number;
  /** 0 (calm/drowsy) to 1 (highly alert/excited/startled) */
  arousal: number;
  /** 0 (indifferent) to 1 (deeply intrigued) */
  curiosity: number;
  /** 0 (guarded/cool) to 1 (open/affectionate) */
  warmth: number;
  /** 0 (relaxed) to 1 (tense/uneasy) */
  tension: number;
  /** Human-readable Norwegian label for current mood */
  moodLabel: string;
}

export interface PersonalityProfile {
  name: string;
  role: string;
  traits: string[];
  description: string;
  baselineEmotion: EmotionalState;
}

export interface ReactionPhase {
  /** Milliseconds after reaction starts when this phase begins */
  atMs: number;
  /** How long to hold or transition across this phase */
  durationMs: number;
  /** Brief description of this micro-phase (e.g. "Rask orientering mot lyden") */
  label: string;
  /** Individual anatomical component targets composed by AI */
  pose: PartialFacialHeadPose;
  /** Optional deliberate blink trigger at start of phase */
  triggerBlink?: boolean;
}

export interface ReactionPlan {
  id: string;
  timestamp: number;
  source: 'gemini' | 'local-fallback';
  triggerText: string;
  /** Character's private internal reflection in Norwegian */
  internalThought: string;
  /** New mood label after this event */
  moodLabel: string;
  /** Relative adjustments to persistent emotional state */
  emotionDelta: {
    valence: number;
    arousal: number;
    curiosity: number;
    warmth: number;
    tension: number;
  };
  /** Ordered sequence of composed anatomical poses */
  phases: ReactionPhase[];
}

export interface MemoryEntry {
  timestamp: number;
  event: string;
  thought: string;
  moodLabel: string;
}

export interface CharacterAppearance {
  /** -1 (jentetrekk / feminin) to +1 (gutte-/mandige trekk), 0 = nøytral */
  genderTraits: number;
  /** -1 (barn / barnlige trekk) to +1 (voksen / modne trekk), 0 = nøytral */
  ageTraits: number;
  /** Eye size multiplier: 0.75 to 1.85 */
  eyeSize: number;
  /** Eye shape: -1 (smale / mandelformede) to +1 (runde), 0 = nøytral */
  eyeRoundness: number;
  /** Outer eye corner ending / tilt: -1 (nedover) to +1 (oppover / katteøye), 0 = nøytral */
  eyeCornerTilt: number;
  /** Independent eyeball size multiplier: 0.75 to 1.45 */
  eyeballSize: number;
  /** Nose size multiplier: 0.70 to 1.35 */
  noseSize: number;
  /** Nose width: -1 (smal) to +1 (bred), 0 = nøytral */
  noseWidth: number;
  /** Nose bridge length: -1 (kort) to +1 (lang), 0 = nøytral */
  noseLength: number;
  /** Mouth size multiplier: 0.75 to 1.35 */
  mouthSize: number;
  /** Mouth horizontal length / width: -1 (kort/smal) to +1 (lang/bred), 0 = nøytral */
  mouthWidth: number;
  /** Lip thickness / fullness: 0.60 (tynne) to 1.60 (fyldige), 1.0 = nøytral */
  lipThickness: number;
  /** Philtrum groove & Cupid's bow definition: -1 (myk/glatt) to +1 (markert), 0 = nøytral */
  philtrumDepth: number;
  /** Eyebrow size / prominence multiplier: 0.55 to 1.85 */
  browSize: number;
  /** Ear size multiplier: 0.65 (små) to 1.55 (store), 1.0 = nøytral */
  earSize: number;
  /** Ear protrusion: -1 (flate inntil hodet) to +1 (utstående), 0 = nøytral */
  earProtrusion: number;
}

export function createDefaultAppearance(): CharacterAppearance {
  return {
    genderTraits: 0,
    ageTraits: 0,
    eyeSize: 1.0,
    eyeRoundness: 0,
    eyeCornerTilt: 0,
    eyeballSize: 1.0,
    noseSize: 1.0,
    noseWidth: 0,
    noseLength: 0,
    mouthSize: 1.0,
    mouthWidth: 0,
    lipThickness: 1.0,
    philtrumDepth: 0,
    browSize: 1.0,
    earSize: 1.0,
    earProtrusion: 0,
  };
}

export function createNeutralPose(): FacialHeadPose {
  return {
    eyes: { gazeX: 0, gazeY: 0 },
    eyelids: { blinkL: 0, blinkR: 0, wideL: 0, wideR: 0, squintL: 0, squintR: 0 },
    eyebrows: { innerUp: 0, outerUpL: 0, outerUpR: 0, downL: 0, downR: 0 },
    cheeks: { squintL: 0, squintR: 0, puff: 0, noseSneer: 0 },
    lipsJaw: {
      smileL: 0,
      smileR: 0,
      frownL: 0,
      frownR: 0,
      jawOpen: 0,
      pucker: 0,
      funnel: 0,
      press: 0,
      stretch: 0,
      shrugLower: 0,
    },
    head: { yaw: 0, pitch: 0, roll: 0 },
  };
}
