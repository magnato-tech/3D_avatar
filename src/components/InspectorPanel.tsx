import { useEffect, useState } from 'react';
import { Activity, Brain, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import {
  composeAppearance,
  DEFAULT_PRESET_SELECTION,
  type AgePreset,
  type AppearancePresetSelection,
  type ContinentPreset,
  type GenderPreset,
  type StylePreset,
} from '../types/appearancePresets';
import type {
  CharacterAppearance,
  EmotionalState,
  FacialHeadPose,
  MemoryEntry,
  PartialFacialHeadPose,
  PersonalityProfile,
  ReactionPlan,
} from '../types/character';
import { createDefaultAppearance } from '../types/character';

export type InspectorTab = 'state' | 'appearance' | 'anatomy' | 'brain';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  personality: PersonalityProfile;
  emotion: EmotionalState;
  memory: MemoryEntry[];
  appearance: CharacterAppearance;
  onChangeAppearance: (next: CharacterAppearance) => void;
  resetEpoch: number;
  onResetAll: () => void;
  livePose: FacialHeadPose;
  manualMode: boolean;
  manualOverride: PartialFacialHeadPose;
  onToggleManualMode: (enabled: boolean) => void;
  onUpdateManualOverride: (next: PartialFacialHeadPose) => void;
  apiKey: string;
  onChangeApiKey: (key: string) => void;
  model: string;
  onChangeModel: (model: string) => void;
  latestReaction: ReactionPlan | null;
  brainError: string | null;
}

function Meter({ label, value, min = 0, max = 1, color = '#7aa7ff' }: { label: string; value: number; min?: number; max?: number; color?: string }) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return (
    <div className="meter-row">
      <div className="meter-head">
        <span>{label}</span>
        <span>{value.toFixed(2)}</span>
      </div>
      <div className="meter-track">
        <div className="meter-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function InspectorPanel({
  activeTab,
  onChangeTab,
  personality,
  emotion,
  memory,
  appearance,
  onChangeAppearance,
  resetEpoch,
  onResetAll,
  livePose,
  manualMode,
  manualOverride,
  onToggleManualMode,
  onUpdateManualOverride,
  apiKey,
  onChangeApiKey,
  model,
  onChangeModel,
  latestReaction,
  brainError,
}: InspectorPanelProps) {
  const [presetSel, setPresetSel] = useState<AppearancePresetSelection>(DEFAULT_PRESET_SELECTION);
  const [presetModified, setPresetModified] = useState(false);

  useEffect(() => {
    setPresetSel(DEFAULT_PRESET_SELECTION);
    setPresetModified(false);
  }, [resetEpoch]);

  const updatePresetCategory = <K extends keyof AppearancePresetSelection>(
    key: K,
    val: AppearancePresetSelection[K]
  ) => {
    const next = { ...presetSel, [key]: val };
    setPresetSel(next);
    setPresetModified(false);
    onChangeAppearance(composeAppearance(next));
  };

  const handleManualAppearanceSlider = (next: CharacterAppearance) => {
    setPresetModified(true);
    onChangeAppearance(next);
  };

  const resetAllAppearance = () => {
    setPresetSel(DEFAULT_PRESET_SELECTION);
    setPresetModified(false);
    onChangeAppearance(createDefaultAppearance());
  };

  const setManual = <K extends keyof PartialFacialHeadPose>(
    group: K,
    field: string,
    val: number
  ) => {
    onUpdateManualOverride({
      ...manualOverride,
      [group]: {
        ...(manualOverride[group] as Record<string, number> | undefined),
        [field]: val,
      },
    });
  };

  return (
    <aside className="inspector-drawer glass">
      <div className="inspector-tabs four-cols">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'state' ? 'active' : ''}`}
          onClick={() => onChangeTab('state')}
        >
          <Activity size={13} />
          Tilstand
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'appearance' ? 'active' : ''}`}
          onClick={() => onChangeTab('appearance')}
        >
          <Sparkles size={13} />
          Utseende
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'anatomy' ? 'active' : ''}`}
          onClick={() => onChangeTab('anatomy')}
        >
          <Sliders size={13} />
          Anatomi
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'brain' ? 'active' : ''}`}
          onClick={() => onChangeTab('brain')}
        >
          <Brain size={13} />
          Gemini
        </button>
      </div>

      <div className="inspector-body">
        {activeTab === 'appearance' && (
          <>
            <button
              type="button"
              className="chip-btn"
              style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 10px' }}
              onClick={onResetAll}
            >
              <RotateCcw size={13} />
              Nøytral (still alt til nøytralt)
            </button>

            <div className="preset-groups">
              <div>
                <h3 className="section-title">1. Kjønn</h3>
                <div className="chips-row">
                  {(
                    [
                      ['neutral', 'Nøytral'],
                      ['female', 'Kvinne'],
                      ['male', 'Mann'],
                    ] as [GenderPreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`chip-btn ${presetSel.gender === val ? 'active' : ''}`}
                      onClick={() => updatePresetCategory('gender', val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="section-title">2. Alder</h3>
                <div className="chips-row">
                  {(
                    [
                      ['baby', 'Baby'],
                      ['child', 'Barn'],
                      ['youth', 'Ungdom'],
                      ['adult', 'Voksen'],
                      ['elder', 'Gammel'],
                    ] as [AgePreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`chip-btn ${presetSel.age === val ? 'active' : ''}`}
                      onClick={() => updatePresetCategory('age', val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="section-title">3. Kontinent</h3>
                <div className="chips-row">
                  {(
                    [
                      ['neutral', 'Nøytral'],
                      ['european', 'Europeisk'],
                      ['asian', 'Asiatisk'],
                      ['african', 'Afrikansk'],
                    ] as [ContinentPreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`chip-btn ${presetSel.continent === val ? 'active' : ''}`}
                      onClick={() => updatePresetCategory('continent', val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="section-title">4. Stil</h3>
                <div className="chips-row">
                  {(
                    [
                      ['natural', 'Naturlig'],
                      ['cartoon', 'Tegneserie'],
                    ] as [StylePreset, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      className={`chip-btn ${presetSel.style === val ? 'active' : ''}`}
                      onClick={() => updatePresetCategory('style', val)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <h3 className="section-title" style={{ marginBottom: 0 }}>
                  Finjuster proporsjoner
                </h3>
                {presetModified && (
                  <span style={{ fontSize: 11, color: 'var(--accent)' }}>Tilpasset</span>
                )}
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Barn ↔ Voksen</span>
                  <span>
                    {appearance.ageTraits < -0.1
                      ? `Barn ${Math.round(Math.abs(appearance.ageTraits) * 100)}%`
                      : appearance.ageTraits > 0.1
                      ? `Voksen ${Math.round(appearance.ageTraits * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.ageTraits}
                  onChange={(e) =>
                    handleManualAppearanceSlider({ ...appearance, ageTraits: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Jente ↔ Gutt / Mandig</span>
                  <span>
                    {appearance.genderTraits < -0.1
                      ? `Jente ${Math.round(Math.abs(appearance.genderTraits) * 100)}%`
                      : appearance.genderTraits > 0.1
                      ? `Mandig ${Math.round(appearance.genderTraits * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.genderTraits}
                  onChange={(e) =>
                    handleManualAppearanceSlider({ ...appearance, genderTraits: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Øyne størrelse</span>
                  <span>{Math.round(appearance.eyeSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.85}
                  step={0.02}
                  value={appearance.eyeSize}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, eyeSize: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Øyeform: Smale ↔ Runde</span>
                  <span>
                    {appearance.eyeRoundness < -0.1
                      ? `Smale ${Math.round(Math.abs(appearance.eyeRoundness) * 100)}%`
                      : appearance.eyeRoundness > 0.1
                      ? `Runde ${Math.round(appearance.eyeRoundness * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.eyeRoundness}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, eyeRoundness: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Øye-avslutning: Ned ↔ Opp</span>
                  <span>
                    {appearance.eyeCornerTilt < -0.1
                      ? `Ned ${Math.round(Math.abs(appearance.eyeCornerTilt) * 100)}%`
                      : appearance.eyeCornerTilt > 0.1
                      ? `Opp ${Math.round(appearance.eyeCornerTilt * 100)}%`
                      : 'Rett'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.eyeCornerTilt}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, eyeCornerTilt: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Øyeeple størrelse</span>
                  <span>{Math.round(appearance.eyeballSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.45}
                  step={0.02}
                  value={appearance.eyeballSize}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, eyeballSize: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Nese størrelse</span>
                  <span>{Math.round(appearance.noseSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.35}
                  step={0.02}
                  value={appearance.noseSize}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, noseSize: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Neseform: Smal ↔ Bred</span>
                  <span>
                    {appearance.noseWidth < -0.1
                      ? `Smal ${Math.round(Math.abs(appearance.noseWidth) * 100)}%`
                      : appearance.noseWidth > 0.1
                      ? `Bred ${Math.round(appearance.noseWidth * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.noseWidth}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, noseWidth: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Neserygg lengde: Kort ↔ Lang</span>
                  <span>
                    {appearance.noseLength < -0.1
                      ? `Kort ${Math.round(Math.abs(appearance.noseLength) * 100)}%`
                      : appearance.noseLength > 0.1
                      ? `Lang ${Math.round(appearance.noseLength * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.noseLength}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, noseLength: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Munn størrelse</span>
                  <span>{Math.round(appearance.mouthSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.45}
                  step={0.02}
                  value={appearance.mouthSize}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, mouthSize: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Munnlengde: Kort ↔ Lang</span>
                  <span>
                    {appearance.mouthWidth < -0.1
                      ? `Kort ${Math.round(Math.abs(appearance.mouthWidth) * 100)}%`
                      : appearance.mouthWidth > 0.1
                      ? `Lang ${Math.round(appearance.mouthWidth * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.mouthWidth}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, mouthWidth: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Leppetykkelse</span>
                  <span>{Math.round(appearance.lipThickness * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.4}
                  step={0.05}
                  value={appearance.lipThickness}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, lipThickness: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Amorbue & spor (nese–leppe)</span>
                  <span>
                    {appearance.philtrumDepth < -0.1
                      ? `Myk ${Math.round(Math.abs(appearance.philtrumDepth) * 100)}%`
                      : appearance.philtrumDepth > 0.1
                      ? `Markert ${Math.round(appearance.philtrumDepth * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.philtrumDepth}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, philtrumDepth: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Øyebryn størrelse</span>
                  <span>{Math.round(appearance.browSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.55}
                  max={1.85}
                  step={0.02}
                  value={appearance.browSize}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, browSize: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Ører størrelse</span>
                  <span>{Math.round(appearance.earSize * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.55}
                  step={0.02}
                  value={appearance.earSize}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, earSize: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-row">
                <div className="meter-head">
                  <span>Ører: Flate ↔ Utstående</span>
                  <span>
                    {appearance.earProtrusion < -0.1
                      ? `Flate ${Math.round(Math.abs(appearance.earProtrusion) * 100)}%`
                      : appearance.earProtrusion > 0.1
                      ? `Utstående ${Math.round(appearance.earProtrusion * 100)}%`
                      : 'Nøytral'}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={appearance.earProtrusion}
                  onChange={(e) =>
                    onChangeAppearance({ ...appearance, earProtrusion: Number(e.target.value) })
                  }
                />
              </div>

              <button
                type="button"
                className="chip-btn"
                onClick={resetAllAppearance}
              >
                Tilbakestill utseende
              </button>
            </div>
          </>
        )}
        {activeTab === 'state' && (
          <>
            <div>
              <h3 className="section-title">Vedvarende emosjonell tilstand</h3>
              <div className="meter-list">
                <Meter label="Valence (negativ → positiv)" value={emotion.valence} min={-1} max={1} color="#4ade80" />
                <Meter label="Arousal (rolig → aktivert)" value={emotion.arousal} color="#fbbf24" />
                <Meter label="Nysgjerrighet" value={emotion.curiosity} color="#7aa7ff" />
                <Meter label="Varme" value={emotion.warmth} color="#f472b6" />
                <Meter label="Spenning" value={emotion.tension} color="#fb7185" />
              </div>
            </div>

            <div>
              <h3 className="section-title">Personlighet · {personality.name}</h3>
              <div className="trait-tags" style={{ marginBottom: 8 }}>
                {personality.traits.map((t) => (
                  <span key={t} className="trait-tag">
                    {t}
                  </span>
                ))}
              </div>
              <p style={{ margin: 0, fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                {personality.description}
              </p>
            </div>

            <div>
              <h3 className="section-title">Korttidsminne</h3>
              {memory.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                  Ingen hendelser ennå. Send en hendelse eller aktiver autonom puls.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[...memory].reverse().slice(0, 6).map((m, idx) => (
                    <div key={`${m.timestamp}-${idx}`} className="memory-item">
                      <div className="memory-event">{m.event}</div>
                      <div className="memory-thought">«{m.thought}»</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'anatomy' && (
          <>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12.5,
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.04)',
                cursor: 'pointer',
              }}
            >
              <span>Manuell overstyring (test)</span>
              <input
                type="checkbox"
                checked={manualMode}
                onChange={(e) => onToggleManualMode(e.target.checked)}
              />
            </label>

            {!manualMode ? (
              <div className="meter-list">
                <h3 className="section-title">Sanntids-kanaler (AI + Autonom motor)</h3>
                <Meter label="Øyne · Blikk X" value={livePose.eyes.gazeX} min={-1} max={1} />
                <Meter label="Øyne · Blikk Y" value={livePose.eyes.gazeY} min={-1} max={1} />
                <Meter label="Øyelokk · Blunk (V/H)" value={(livePose.eyelids.blinkL + livePose.eyelids.blinkR) / 2} />
                <Meter label="Øyelokk · Åpne (wide)" value={(livePose.eyelids.wideL + livePose.eyelids.wideR) / 2} />
                <Meter label="Øyebryn · Indre opp" value={livePose.eyebrows.innerUp} />
                <Meter label="Øyebryn · Ytre opp (V/H)" value={(livePose.eyebrows.outerUpL + livePose.eyebrows.outerUpR) / 2} />
                <Meter label="Øyebryn · Rynk (ned)" value={(livePose.eyebrows.downL + livePose.eyebrows.downR) / 2} />
                <Meter label="Kinn · Løft (smil)" value={(livePose.cheeks.squintL + livePose.cheeks.squintR) / 2} />
                <Meter label="Lepper · Smil" value={(livePose.lipsJaw.smileL + livePose.lipsJaw.smileR) / 2} />
                <Meter label="Lepper · Surmunn" value={(livePose.lipsJaw.frownL + livePose.lipsJaw.frownR) / 2} />
                <Meter label="Kjeve · Åpen" value={livePose.lipsJaw.jawOpen} />
                <Meter label="Hode · Yaw (°)" value={livePose.head.yaw} min={-35} max={35} color="#4ade80" />
                <Meter label="Hode · Pitch (°)" value={livePose.head.pitch} min={-25} max={25} color="#4ade80" />
                <Meter label="Hode · Roll (°)" value={livePose.head.roll} min={-22} max={22} color="#4ade80" />
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="slider-row">
                  <span>Øyne X ({(manualOverride.eyes?.gazeX ?? 0).toFixed(2)})</span>
                  <input type="range" min={-1} max={1} step={0.05} value={manualOverride.eyes?.gazeX ?? 0} onChange={(e) => setManual('eyes', 'gazeX', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Øyne Y ({(manualOverride.eyes?.gazeY ?? 0).toFixed(2)})</span>
                  <input type="range" min={-1} max={1} step={0.05} value={manualOverride.eyes?.gazeY ?? 0} onChange={(e) => setManual('eyes', 'gazeY', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Øyelokk vidåpne ({(manualOverride.eyelids?.wideL ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.eyelids?.wideL ?? 0} onChange={(e) => { const v = Number(e.target.value); onUpdateManualOverride({ ...manualOverride, eyelids: { ...manualOverride.eyelids, wideL: v, wideR: v } }); }} />
                </div>
                <div className="slider-row">
                  <span>Øyebryn indre opp ({(manualOverride.eyebrows?.innerUp ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.eyebrows?.innerUp ?? 0} onChange={(e) => setManual('eyebrows', 'innerUp', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Øyebryn ytre høyre opp ({(manualOverride.eyebrows?.outerUpR ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.eyebrows?.outerUpR ?? 0} onChange={(e) => setManual('eyebrows', 'outerUpR', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Øyebryn rynk ({(manualOverride.eyebrows?.downL ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.eyebrows?.downL ?? 0} onChange={(e) => { const v = Number(e.target.value); onUpdateManualOverride({ ...manualOverride, eyebrows: { ...manualOverride.eyebrows, downL: v, downR: v } }); }} />
                </div>
                <div className="slider-row">
                  <span>Kinn løft ({(manualOverride.cheeks?.squintL ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.cheeks?.squintL ?? 0} onChange={(e) => { const v = Number(e.target.value); onUpdateManualOverride({ ...manualOverride, cheeks: { ...manualOverride.cheeks, squintL: v, squintR: v } }); }} />
                </div>
                <div className="slider-row">
                  <span>Lepper smil ({(manualOverride.lipsJaw?.smileL ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.lipsJaw?.smileL ?? 0} onChange={(e) => { const v = Number(e.target.value); onUpdateManualOverride({ ...manualOverride, lipsJaw: { ...manualOverride.lipsJaw, smileL: v, smileR: v } }); }} />
                </div>
                <div className="slider-row">
                  <span>Kjeve åpen ({(manualOverride.lipsJaw?.jawOpen ?? 0).toFixed(2)})</span>
                  <input type="range" min={0} max={1} step={0.05} value={manualOverride.lipsJaw?.jawOpen ?? 0} onChange={(e) => setManual('lipsJaw', 'jawOpen', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Hode Yaw ({(manualOverride.head?.yaw ?? 0).toFixed(0)}°)</span>
                  <input type="range" min={-30} max={30} step={1} value={manualOverride.head?.yaw ?? 0} onChange={(e) => setManual('head', 'yaw', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Hode Pitch ({(manualOverride.head?.pitch ?? 0).toFixed(0)}°)</span>
                  <input type="range" min={-20} max={20} step={1} value={manualOverride.head?.pitch ?? 0} onChange={(e) => setManual('head', 'pitch', Number(e.target.value))} />
                </div>
                <div className="slider-row">
                  <span>Hode Roll ({(manualOverride.head?.roll ?? 0).toFixed(0)}°)</span>
                  <input type="range" min={-18} max={18} step={1} value={manualOverride.head?.roll ?? 0} onChange={(e) => setManual('head', 'roll', Number(e.target.value))} />
                </div>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => onUpdateManualOverride({})}
                >
                  Nullstill overstyring
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'brain' && (
          <>
            <div>
              <h3 className="section-title">Gemini autonom hjerne</h3>
              <label className="field-label" htmlFor="gemini-api-key">
                Gemini API-nøkkel (lagres kun lokalt i nettleseren)
              </label>
              <input
                id="gemini-api-key"
                type="password"
                className="text-field"
                placeholder="Lim inn AIza… for å aktivere Gemini"
                value={apiKey}
                onChange={(e) => onChangeApiKey(e.target.value)}
              />
              <p style={{ margin: '6px 0 0', fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                Uten API-nøkkel brukes en enkel lokal fallback-modus for demonstrasjon. Med Gemini-nøkkel tolker modellen enhver situasjon fritt og komponerer individuelle ansiktsbevegelser i sanntid.
              </p>
            </div>

            <div>
              <label className="field-label" htmlFor="gemini-model">
                Modell
              </label>
              <select
                id="gemini-model"
                className="text-field"
                value={model}
                onChange={(e) => onChangeModel(e.target.value)}
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (Anbefalt – rask sanntid)</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro (Dypere nyanser)</option>
              </select>
            </div>

            {brainError && <div className="error-banner">{brainError}</div>}

            <div>
              <h3 className="section-title">Siste AI-komponerte reaksjon (JSON)</h3>
              <pre className="json-box">
                {latestReaction
                  ? JSON.stringify(
                      {
                        source: latestReaction.source,
                        moodLabel: latestReaction.moodLabel,
                        internalThought: latestReaction.internalThought,
                        emotionDelta: latestReaction.emotionDelta,
                        phases: latestReaction.phases,
                      },
                      null,
                      2
                    )
                  : 'Ingen reaksjon generert ennå.'}
              </pre>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
