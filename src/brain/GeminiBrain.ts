import { GoogleGenAI, Type } from '@google/genai';
import type {
  EmotionalState,
  MemoryEntry,
  PartialFacialHeadPose,
  PersonalityProfile,
  ReactionPhase,
  ReactionPlan,
} from '../types/character';

export interface BrainConfig {
  apiKey: string;
  model: string;
}

export interface BrainInput {
  eventText: string;
  eventKind: 'user_speech' | 'environment_event' | 'ambient_tick';
  personality: PersonalityProfile;
  emotion: EmotionalState;
  memory: MemoryEntry[];
}

const SYSTEM_INSTRUCTION = `Du er den autonome hjernen og ansikts-motorikken til en sanntids 3D-karakter.
Du mottar karakterens personlighet, nåværende vedvarende emosjonelle tilstand, korttidsminne og en ny hendelse eller ytring.

Din oppgave er å bestemme hvordan karakteren spontant, troverdig og menneskelig reagerer ved å KOMPONERE individuelle anatomiske kontroller (øyne, øyelokk, øyebryn, kinn, lepper/kjeve og hode) over 2 til 3 naturlige faser.

VIKTIGE PRINSIPPER FOR NATURLIGE UTTRYKK:
1. Unngå overdrevne tegneserie-uttrykk. Bruk realistiske verdier (ofte 0.15–0.65, sjelden 1.0 med mindre det er sjokk).
2. Bruk subtil asymmetri der det passer (f.eks. én øyebryns-ytterkant litt høyere ved nysgjerrighet, lett skjevt smil, lett hodetilt / roll).
3. Tenk i faser som et ekte menneske:
   - Fase 1 (atMs: 0, durationMs: 300–550): Umiddelbar mikro-reaksjon (øyne/blikk orienterer seg først, evt. blunk eller lett bryn-bevegelse).
   - Fase 2 (atMs: 350–600, durationMs: 1200–2200): Hovedreaksjonen der hode, bryn, kinn og lepper uttrykker den emosjonelle tolkningen.
   - Fase 3 (atMs: 1700–2600, durationMs: 1100–1800): Etterklang / rolig landing som bærer den nye stemningen videre.
4. Kontinuerlig emosjonell tilstand: Reaksjonen skal farges av hvordan karakteren ALLEREDE føler seg (f.eks. hvis hun er anspent, vil selv en mild hendelse gi en mer forsiktig reaksjon).
5. Skriv internalThought, moodLabel og phase.label på naturlig, levende norsk.

ANATOMISKE OMRÅDER:
- eyes.gazeX: -1 (venstre) til +1 (høyre)
- eyes.gazeY: -1 (ned) til +1 (opp)
- eyelids: blinkL, blinkR, wideL, wideR, squintL, squintR (0 til 1)
- eyebrows: innerUp, outerUpL, outerUpR, downL, downR (0 til 1)
- cheeks: squintL, squintR (ekte smil løfter kinn), puff, noseSneer (0 til 1)
- lipsJaw: smileL, smileR, frownL, frownR, jawOpen, pucker, funnel, press, stretch, shrugLower (0 til 1)
- head: yaw (-30 til +30 grader, positiv = høyre), pitch (-20 til +20 grader, positiv = opp), roll (-18 til +18 grader, positiv = tilt høyre)

Svar KUN med gyldig JSON i henhold til skjemaet.`;

const POSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    eyes: {
      type: Type.OBJECT,
      properties: {
        gazeX: { type: Type.NUMBER },
        gazeY: { type: Type.NUMBER },
      },
    },
    eyelids: {
      type: Type.OBJECT,
      properties: {
        blinkL: { type: Type.NUMBER },
        blinkR: { type: Type.NUMBER },
        wideL: { type: Type.NUMBER },
        wideR: { type: Type.NUMBER },
        squintL: { type: Type.NUMBER },
        squintR: { type: Type.NUMBER },
      },
    },
    eyebrows: {
      type: Type.OBJECT,
      properties: {
        innerUp: { type: Type.NUMBER },
        outerUpL: { type: Type.NUMBER },
        outerUpR: { type: Type.NUMBER },
        downL: { type: Type.NUMBER },
        downR: { type: Type.NUMBER },
      },
    },
    cheeks: {
      type: Type.OBJECT,
      properties: {
        squintL: { type: Type.NUMBER },
        squintR: { type: Type.NUMBER },
        puff: { type: Type.NUMBER },
        noseSneer: { type: Type.NUMBER },
      },
    },
    lipsJaw: {
      type: Type.OBJECT,
      properties: {
        smileL: { type: Type.NUMBER },
        smileR: { type: Type.NUMBER },
        frownL: { type: Type.NUMBER },
        frownR: { type: Type.NUMBER },
        jawOpen: { type: Type.NUMBER },
        pucker: { type: Type.NUMBER },
        funnel: { type: Type.NUMBER },
        press: { type: Type.NUMBER },
        stretch: { type: Type.NUMBER },
        shrugLower: { type: Type.NUMBER },
      },
    },
    head: {
      type: Type.OBJECT,
      properties: {
        yaw: { type: Type.NUMBER },
        pitch: { type: Type.NUMBER },
        roll: { type: Type.NUMBER },
      },
    },
  },
};

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: ['internalThought', 'moodLabel', 'emotionDelta', 'phases'],
  properties: {
    internalThought: { type: Type.STRING },
    moodLabel: { type: Type.STRING },
    emotionDelta: {
      type: Type.OBJECT,
      required: ['valence', 'arousal', 'curiosity', 'warmth', 'tension'],
      properties: {
        valence: { type: Type.NUMBER },
        arousal: { type: Type.NUMBER },
        curiosity: { type: Type.NUMBER },
        warmth: { type: Type.NUMBER },
        tension: { type: Type.NUMBER },
      },
    },
    phases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['atMs', 'durationMs', 'label', 'pose'],
        properties: {
          atMs: { type: Type.NUMBER },
          durationMs: { type: Type.NUMBER },
          label: { type: Type.STRING },
          triggerBlink: { type: Type.BOOLEAN },
          pose: POSE_SCHEMA,
        },
      },
    },
  },
};

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Calls Gemini to autonomously interpret the situation and compose anatomical reactions.
 * Falls back cleanly to a local semantic heuristic if no API key is configured.
 */
export async function generateAutonomousReaction(
  input: BrainInput,
  config: BrainConfig
): Promise<ReactionPlan> {
  const trimmedKey = config.apiKey.trim();
  if (!trimmedKey) {
    return localFallbackReact(input);
  }

  const ai = new GoogleGenAI({ apiKey: trimmedKey });

  const memorySummary =
    input.memory.length > 0
      ? input.memory
          .slice(-5)
          .map((m) => `- Hendelse: "${m.event}" -> Tanke: "${m.thought}" (${m.moodLabel})`)
          .join('\n')
      : 'Ingen nylige hendelser ennå.';

  const userPrompt = `KARAKTER: ${input.personality.name}
TREKK: ${input.personality.traits.join(', ')}
BESKRIVELSE: ${input.personality.description}

NÅVÆRENDE EMOSJONELL TILSTAND:
- Valence (-1..1): ${input.emotion.valence.toFixed(2)}
- Arousal (0..1): ${input.emotion.arousal.toFixed(2)}
- Nysgjerrighet (0..1): ${input.emotion.curiosity.toFixed(2)}
- Varme (0..1): ${input.emotion.warmth.toFixed(2)}
- Spenning (0..1): ${input.emotion.tension.toFixed(2)}
- Stemning: ${input.emotion.moodLabel}

KORTTIDSMINNE:
${memorySummary}

NY ${input.eventKind === 'ambient_tick' ? 'STILLE OBSERVASJON' : input.eventKind === 'environment_event' ? 'HENDELSE I OMGIVELSENE' : 'YTRING / INPUT'}:
"${input.eventText}"

Komponer karakterens spontane, naturlige reaksjon i JSON.`;

  const response = await ai.models.generateContent({
    model: config.model || 'gemini-2.5-flash',
    contents: userPrompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.75,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returnerte tomt svar.');
  }

  const parsed = JSON.parse(text) as {
    internalThought: string;
    moodLabel: string;
    emotionDelta: ReactionPlan['emotionDelta'];
    phases: ReactionPhase[];
  };

  return {
    id: uid(),
    timestamp: Date.now(),
    source: 'gemini',
    triggerText: input.eventText,
    internalThought: parsed.internalThought,
    moodLabel: parsed.moodLabel,
    emotionDelta: parsed.emotionDelta,
    phases: sanitizePhases(parsed.phases),
  };
}

function sanitizePhases(phases: ReactionPhase[]): ReactionPhase[] {
  if (!Array.isArray(phases) || phases.length === 0) return [];
  return phases.slice(0, 4).map((p, idx) => ({
    atMs: typeof p.atMs === 'number' && p.atMs >= 0 ? p.atMs : idx * 600,
    durationMs: typeof p.durationMs === 'number' && p.durationMs >= 150 ? Math.min(p.durationMs, 4500) : 1200,
    label: p.label || `Fase ${idx + 1}`,
    triggerBlink: Boolean(p.triggerBlink),
    pose: p.pose || {},
  }));
}

/**
 * Local heuristic fallback used ONLY when no Gemini API key is set yet,
 * so the prototype can still be observed and tested immediately.
 */
function localFallbackReact(input: BrainInput): ReactionPlan {
  const lower = input.eventText.toLowerCase();

  // Startle / sudden sound
  if (/(lyd|smell|glass|knuser|plutselig|skvett|bak deg|høyre|venstre|dør)/.test(lower)) {
    const dir = lower.includes('venstre') ? -1 : 1;
    return {
      id: uid(),
      timestamp: Date.now(),
      source: 'local-fallback',
      triggerText: input.eventText,
      internalThought: 'Oi – hva var det?! Blikket mitt gikk dit med en gang.',
      moodLabel: 'Skvetten og på vakt',
      emotionDelta: { valence: -0.15, arousal: 0.52, curiosity: 0.25, warmth: -0.08, tension: 0.48 },
      phases: [
        {
          atMs: 0,
          durationMs: 420,
          label: 'Umiddelbar refleks mot lyden',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: dir * 0.85, gazeY: 0.08 },
            eyelids: { wideL: 0.72, wideR: 0.72 },
            eyebrows: { innerUp: 0.55, outerUpL: 0.45, outerUpR: 0.45 },
            lipsJaw: { jawOpen: 0.28, stretch: 0.22 },
            head: { yaw: dir * 20, pitch: 4, roll: -dir * 4 },
          },
        },
        {
          atMs: 440,
          durationMs: 1400,
          label: 'Vurderer hva som skjedde',
          pose: {
            eyes: { gazeX: dir * 0.6, gazeY: -0.05 },
            eyelids: { squintL: 0.28, squintR: 0.24, wideL: 0.15, wideR: 0.15 },
            eyebrows: { downL: 0.35, downR: 0.28, innerUp: 0.2 },
            lipsJaw: { press: 0.32, jawOpen: 0.04 },
            head: { yaw: dir * 16, pitch: -2, roll: dir * 4 },
          },
        },
        {
          atMs: 1860,
          durationMs: 1200,
          label: 'Ser tilbake og puster ut',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: 0.05, gazeY: 0 },
            eyebrows: { innerUp: 0.15 },
            lipsJaw: { smileL: 0.12, smileR: 0.14, press: 0.1 },
            head: { yaw: 2, pitch: -1, roll: 2 },
          },
        },
      ],
    };
  }

  // Angry / irritated
  if (/(sint|irritert|forbanna|rasende|urettferdig|arg|frustrert)/.test(lower)) {
    return {
      id: uid(),
      timestamp: Date.now(),
      source: 'local-fallback',
      triggerText: input.eventText,
      internalThought: 'Nei, nå kjente jeg at det kokte litt… det der er rett og slett ikke greit.',
      moodLabel: 'Sint og anspent',
      emotionDelta: { valence: -0.58, arousal: 0.55, curiosity: -0.1, warmth: -0.45, tension: 0.65 },
      phases: [
        {
          atMs: 0,
          durationMs: 420,
          label: 'Skarpt, irritert blikk',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: 0, gazeY: 0.04 },
            eyelids: { squintL: 0.42, squintR: 0.42 },
            eyebrows: { downL: 0.75, downR: 0.75 },
            cheeks: { noseSneer: 0.45 },
            lipsJaw: { press: 0.55, frownL: 0.45, frownR: 0.45 },
            head: { yaw: -3, pitch: -7, roll: -3 },
          },
        },
        {
          atMs: 440,
          durationMs: 2100,
          label: 'Tydelig sinne og spenning',
          pose: {
            eyes: { gazeX: 0, gazeY: 0.08 },
            eyelids: { squintL: 0.52, squintR: 0.52 },
            eyebrows: { downL: 0.88, downR: 0.88 },
            cheeks: { noseSneer: 0.58 },
            lipsJaw: { frownL: 0.62, frownR: 0.62, stretch: 0.35, press: 0.45, jawOpen: 0.14 },
            head: { yaw: 2, pitch: -10, roll: 3 },
          },
        },
      ],
    };
  }

  // Focused / concentrated
  if (/(konsentrert|fokus|fokuser|dypt|detalj|tenk|gruble|analys)/.test(lower)) {
    return {
      id: uid(),
      timestamp: Date.now(),
      source: 'local-fallback',
      triggerText: input.eventText,
      internalThought: 'Vent litt… la meg fokusere ordentlig på dette.',
      moodLabel: 'Dypt konsentrert',
      emotionDelta: { valence: 0.04, arousal: 0.24, curiosity: 0.52, warmth: -0.05, tension: 0.24 },
      phases: [
        {
          atMs: 0,
          durationMs: 500,
          label: 'Samler fokuset',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: 0, gazeY: -0.04 },
            eyelids: { squintL: 0.34, squintR: 0.34 },
            eyebrows: { downL: 0.48, downR: 0.42 },
            lipsJaw: { press: 0.36, pucker: 0.16 },
            head: { yaw: -4, pitch: -5, roll: -4 },
          },
        },
        {
          atMs: 520,
          durationMs: 2200,
          label: 'Intens konsentrasjon',
          pose: {
            eyes: { gazeX: 0.02, gazeY: -0.02 },
            eyelids: { squintL: 0.44, squintR: 0.44 },
            eyebrows: { downL: 0.56, downR: 0.52 },
            lipsJaw: { press: 0.42, pucker: 0.22 },
            head: { yaw: 2, pitch: -6, roll: -5 },
          },
        },
      ],
    };
  }

  // Warm compliment / joy / good news
  if (/(glede|begeistr|kompliment|flink|glad|god nyhet|fantastisk|elsker|takk|bra jobba|hyggelig|smil|fin|behagelig|utrolig|snill|dyktig|imponerende)/.test(lower)) {
    return {
      id: uid(),
      timestamp: Date.now(),
      source: 'local-fallback',
      triggerText: input.eventText,
      internalThought: lower.includes('glede')
        ? 'Åh, for en deilig følelse av ren glede!'
        : 'Åh, det gjorde meg ordentlig varm og glad å høre!',
      moodLabel: lower.includes('glede') ? 'Strålende glad' : 'Varm og oppmuntret',
      emotionDelta: { valence: 0.52, arousal: 0.24, curiosity: 0.14, warmth: 0.42, tension: -0.28 },
      phases: [
        {
          atMs: 0,
          durationMs: 450,
          label: 'Liten positiv overraskelse',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: 0, gazeY: 0.06 },
            eyebrows: { innerUp: 0.26, outerUpL: 0.32, outerUpR: 0.28 },
            lipsJaw: { smileL: 0.42, smileR: 0.4, jawOpen: 0.1 },
            head: { yaw: -3, pitch: 5, roll: 5 },
          },
        },
        {
          atMs: 470,
          durationMs: 1950,
          label: 'Ekte, varmt smil',
          pose: {
            eyes: { gazeX: 0.04, gazeY: 0.02 },
            eyelids: { squintL: 0.4, squintR: 0.38 },
            cheeks: { squintL: 0.64, squintR: 0.62 },
            lipsJaw: { smileL: 0.78, smileR: 0.74, jawOpen: 0.16 },
            head: { yaw: 4, pitch: 3, roll: 8 },
          },
        },
        {
          atMs: 2450,
          durationMs: 1200,
          label: 'Behagelig etterklang',
          pose: {
            cheeks: { squintL: 0.3, squintR: 0.28 },
            lipsJaw: { smileL: 0.42, smileR: 0.38 },
            head: { yaw: 1, pitch: 0, roll: 4 },
          },
        },
      ],
    };
  }

  // Sad / bad news / empathy
  if (/(trist|dårlig nyhet|mistet|lei seg|skuffet|vondt|sliten|ensom|synd|beklager)/.test(lower)) {
    return {
      id: uid(),
      timestamp: Date.now(),
      source: 'local-fallback',
      triggerText: input.eventText,
      internalThought: 'Uff, det var tungt å høre… jeg vil bare lytte ordentlig.',
      moodLabel: 'Empatisk og alvorlig',
      emotionDelta: { valence: -0.38, arousal: -0.1, curiosity: 0.05, warmth: 0.22, tension: 0.18 },
      phases: [
        {
          atMs: 0,
          durationMs: 550,
          label: 'Tar inn alvoret',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: -0.1, gazeY: -0.12 },
            eyebrows: { innerUp: 0.52 },
            lipsJaw: { press: 0.28, frownL: 0.25, frownR: 0.25 },
            head: { yaw: -4, pitch: -5, roll: -5 },
          },
        },
        {
          atMs: 570,
          durationMs: 2000,
          label: 'Stille medfølelse',
          pose: {
            eyes: { gazeX: 0, gazeY: -0.05 },
            eyelids: { squintL: 0.14, squintR: 0.14 },
            eyebrows: { innerUp: 0.62 },
            lipsJaw: { frownL: 0.42, frownR: 0.4, shrugLower: 0.28 },
            head: { yaw: 2, pitch: -7, roll: -8 },
          },
        },
      ],
    };
  }

  // Weird / skeptical / puzzling question
  if (/(rart|merkelig|hemmelig|sikker|hvorfor|hvordan|tenker du|teori|spørsmål|\?)/.test(lower)) {
    return {
      id: uid(),
      timestamp: Date.now(),
      source: 'local-fallback',
      triggerText: input.eventText,
      internalThought: 'Hmm… det der var et interessant spørsmål. La meg kjenne litt på det.',
      moodLabel: 'Nysgjerrig og grublende',
      emotionDelta: { valence: 0.06, arousal: 0.14, curiosity: 0.44, warmth: 0.05, tension: 0.04 },
      phases: [
        {
          atMs: 0,
          durationMs: 650,
          label: 'Grublende sideblikk',
          pose: {
            eyes: { gazeX: -0.48, gazeY: 0.28 },
            eyelids: { squintL: 0.22, squintR: 0.12 },
            eyebrows: { outerUpR: 0.46, downL: 0.28, innerUp: 0.12 },
            lipsJaw: { pucker: 0.28, press: 0.2 },
            head: { yaw: -7, pitch: 3, roll: -9 },
          },
        },
        {
          atMs: 680,
          durationMs: 1700,
          label: 'Fokusert nysgjerrighet',
          triggerBlink: true,
          pose: {
            eyes: { gazeX: 0.04, gazeY: 0.04 },
            eyebrows: { outerUpR: 0.36, innerUp: 0.22 },
            lipsJaw: { smileL: 0.18, smileR: 0.08, pucker: 0.12 },
            head: { yaw: 3, pitch: 2, roll: 7 },
          },
        },
      ],
    };
  }

  // Ambient silence / waiting / general observation
  const subtlePose: PartialFacialHeadPose =
    input.eventKind === 'ambient_tick'
      ? {
          eyes: { gazeX: (Math.random() - 0.5) * 0.55, gazeY: (Math.random() - 0.4) * 0.25 },
          eyebrows: { innerUp: 0.16, outerUpL: 0.14 },
          lipsJaw: { smileL: 0.16, smileR: 0.13 },
          head: { yaw: (Math.random() - 0.5) * 14, pitch: (Math.random() - 0.4) * 6, roll: (Math.random() - 0.5) * 9 },
        }
      : {
          eyes: { gazeX: 0.05, gazeY: 0.03 },
          eyebrows: { innerUp: 0.22, outerUpL: 0.2, outerUpR: 0.16 },
          cheeks: { squintL: 0.18, squintR: 0.18 },
          lipsJaw: { smileL: 0.26, smileR: 0.22 },
          head: { yaw: 4, pitch: 2, roll: 6 },
        };

  return {
    id: uid(),
    timestamp: Date.now(),
    source: 'local-fallback',
    triggerText: input.eventText,
    internalThought:
      input.eventKind === 'ambient_tick'
        ? 'Det er stille her akkurat nå… jeg ser meg litt rundt og lar tankene vandre.'
        : 'Interessant – jeg følger nøye med på det du sier.',
    moodLabel: input.eventKind === 'ambient_tick' ? 'Ettertenksom og rolig' : 'Oppmerksom og tilstede',
    emotionDelta: { valence: 0.05, arousal: 0.05, curiosity: 0.15, warmth: 0.08, tension: -0.05 },
    phases: [
      {
        atMs: 0,
        durationMs: 1400,
        label: input.eventKind === 'ambient_tick' ? 'Stille refleksjon' : 'Oppmerksom lytting',
        triggerBlink: true,
        pose: subtlePose,
      },
    ],
  };
}
