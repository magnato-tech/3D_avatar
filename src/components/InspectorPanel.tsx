import { Activity, Brain, Sliders } from 'lucide-react';
import type {
  EmotionalState,
  FacialHeadPose,
  MemoryEntry,
  PartialFacialHeadPose,
  PersonalityProfile,
  ReactionPlan,
} from '../types/character';

export type InspectorTab = 'state' | 'anatomy' | 'brain';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  personality: PersonalityProfile;
  emotion: EmotionalState;
  memory: MemoryEntry[];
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
      <div className="inspector-tabs">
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
