import { useCallback, useEffect, useRef, useState } from 'react';
import { Brain, Eye, PanelRight, RotateCcw, Sparkles } from 'lucide-react';
import {
  applyEmotionDelta,
  decayEmotionTowardBaseline,
  DEFAULT_PERSONALITY,
} from './brain/CharacterState';
import { generateAutonomousReaction } from './brain/GeminiBrain';
import { EventBar } from './components/EventBar';
import { InspectorPanel, type InspectorTab } from './components/InspectorPanel';
import { ViewportCanvas } from './components/ViewportCanvas';
import type { CharacterViewport } from './engine/CharacterViewport';
import type {
  CharacterAppearance,
  EmotionalState,
  FacialHeadPose,
  MemoryEntry,
  PartialFacialHeadPose,
  ReactionPlan,
} from './types/character';
import { createDefaultAppearance, createNeutralPose } from './types/character';

const STORAGE_API_KEY = 'nova_gemini_api_key';
const STORAGE_MODEL = 'nova_gemini_model';

export function App() {
  const viewportRef = useRef<CharacterViewport | null>(null);

  const [modelLoaded, setModelLoaded] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);

  const [emotion, setEmotion] = useState<EmotionalState>(DEFAULT_PERSONALITY.baselineEmotion);
  const emotionRef = useRef(emotion);
  emotionRef.current = emotion;

  const [memory, setMemory] = useState<MemoryEntry[]>([]);
  const memoryRef = useRef(memory);
  memoryRef.current = memory;

  const [latestReaction, setLatestReaction] = useState<ReactionPlan | null>(null);
  const [internalThought, setInternalThought] = useState<string | null>(
    'Jeg er våken og følger med på omgivelsene.'
  );
  const [activePhaseLabel, setActivePhaseLabel] = useState<string | null>(null);
  const [livePose, setLivePose] = useState<FacialHeadPose>(() => createNeutralPose());

  const [isThinking, setIsThinking] = useState(false);
  const isThinkingRef = useRef(false);
  isThinkingRef.current = isThinking;

  const [brainError, setBrainError] = useState<string | null>(null);
  const [ambientPulseEnabled, setAmbientPulseEnabled] = useState(false);
  const lastEventAtRef = useRef<number>(Date.now());

  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('state');

  const [manualMode, setManualMode] = useState(false);
  const [manualOverride, setManualOverride] = useState<PartialFacialHeadPose>({});
  const [expressionScale, setExpressionScale] = useState<number>(1);
  const [appearance, setAppearance] = useState<CharacterAppearance>(() =>
    createDefaultAppearance()
  );
  const [resetEpoch, setResetEpoch] = useState(0);

  const handleResetAllToNeutral = useCallback(() => {
    setAppearance(createDefaultAppearance());
    setEmotion(DEFAULT_PERSONALITY.baselineEmotion);
    setExpressionScale(1);
    setManualMode(false);
    setManualOverride({});
    setInternalThought('Tilbakestilt til nøytral utgangsposisjon.');
    setResetEpoch((n) => n + 1);
  }, []);

  const handleCycleExpressionScale = useCallback(() => {
    setExpressionScale((prev) => (prev >= 5 ? 1 : prev + 1));
  }, []);

  const [apiKey, setApiKey] = useState<string>(() => {
    const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? '';
    return localStorage.getItem(STORAGE_API_KEY) ?? envKey;
  });
  const [model, setModel] = useState<string>(
    () => localStorage.getItem(STORAGE_MODEL) ?? 'gemini-2.5-flash'
  );

  const handleApiKeyChange = (next: string) => {
    setApiKey(next);
    localStorage.setItem(STORAGE_API_KEY, next);
    setBrainError(null);
  };

  const handleModelChange = (next: string) => {
    setModel(next);
    localStorage.setItem(STORAGE_MODEL, next);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setEmotion((prev) =>
        decayEmotionTowardBaseline(prev, DEFAULT_PERSONALITY.baselineEmotion, 1.5)
      );
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  const triggerEvent = useCallback(
    async (
      eventText: string,
      eventKind: 'user_speech' | 'environment_event' | 'ambient_tick'
    ) => {
      if (isThinkingRef.current) return;
      setIsThinking(true);
      setBrainError(null);
      lastEventAtRef.current = Date.now();

      try {
        const plan = await generateAutonomousReaction(
          {
            eventText,
            eventKind,
            personality: DEFAULT_PERSONALITY,
            emotion: emotionRef.current,
            memory: memoryRef.current,
          },
          { apiKey, model }
        );

        setLatestReaction(plan);
        setInternalThought(plan.internalThought);
        setEmotion((prev) => applyEmotionDelta(prev, plan.emotionDelta, plan.moodLabel));

        if (eventKind !== 'ambient_tick') {
          setMemory((prev) => [
            ...prev.slice(-11),
            {
              timestamp: plan.timestamp,
              event: eventText,
              thought: plan.internalThought,
              moodLabel: plan.moodLabel,
            },
          ]);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ukjent feil fra Gemini API.';
        setBrainError(`Gemini-feil: ${msg}`);
      } finally {
        setIsThinking(false);
      }
    },
    [apiKey, model]
  );

  useEffect(() => {
    if (!ambientPulseEnabled) return;
    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastEventAtRef.current;
      if (idleMs >= 14000 && !isThinkingRef.current) {
        void triggerEvent(
          'Det har vært helt stille i rommet en stund. Ingen har sagt noe, men du er tilstede og observerer omgivelsene.',
          'ambient_tick'
        );
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [ambientPulseEnabled, triggerEvent]);

  const handlePoseSample = useCallback((pose: FacialHeadPose, phaseLabel: string | null) => {
    setLivePose(pose);
    setActivePhaseLabel(phaseLabel);
  }, []);

  const hasGeminiKey = apiKey.trim().length > 0;

  return (
    <div className="app-shell">
      <ViewportCanvas
        emotion={emotion}
        latestReaction={latestReaction}
        manualOverride={manualMode ? manualOverride : null}
        expressionScale={expressionScale}
        appearance={appearance}
        viewportRef={viewportRef}
        onLoaded={() => setModelLoaded(true)}
        onError={(msg) => setModelError(msg)}
        onPoseSample={handlePoseSample}
      />

      {!modelLoaded && !modelError && (
        <div className="center-overlay">
          <div className="loading-pill glass">Laster 3D-karakter og ansiktsrigg…</div>
        </div>
      )}

      {modelError && (
        <div className="center-overlay">
          <div className="error-banner glass">{modelError}</div>
        </div>
      )}

      {/* Top HUD */}
      <header className="top-hud">
        <div className="identity-card glass">
          <span className={`status-dot ${isThinking ? 'thinking' : ''}`} />
          <div>
            <div className="identity-title">
              <span className="identity-name">{DEFAULT_PERSONALITY.name}</span>
              <span className="mood-pill">{emotion.moodLabel}</span>
            </div>
            <div className="identity-sub">
              <button
                type="button"
                className={`brain-badge ${hasGeminiKey ? '' : 'fallback'}`}
                onClick={() => {
                  setInspectorOpen(true);
                  setInspectorTab('brain');
                }}
              >
                <Brain size={12} />
                {hasGeminiKey
                  ? `Gemini aktiv (${model})`
                  : 'Lokal demo-fallback · Klikk for å legge inn Gemini API-nøkkel'}
              </button>
            </div>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="icon-btn glass"
            title="Still alt tilbake til nøytralt (utseende, følelser og mimikk)"
            onClick={handleResetAllToNeutral}
          >
            <RotateCcw size={14} />
            Nøytral
          </button>
          <button
            type="button"
            className="icon-btn glass"
            title="Tilpass jente-/mandige trekk og ansiktsproporsjoner"
            onClick={() => {
              setInspectorOpen(true);
              setInspectorTab('appearance');
            }}
          >
            <Sparkles size={15} />
            Utseende
          </button>
          <button
            type="button"
            className="icon-btn glass"
            title="Utløs et naturlig blunk"
            onClick={() => viewportRef.current?.triggerBlink()}
          >
            <Eye size={15} />
            Blunk
          </button>
          <button
            type="button"
            className="icon-btn glass"
            title="Tilbakestill kameravinkel"
            onClick={() => viewportRef.current?.resetCamera()}
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            className={`icon-btn glass ${inspectorOpen ? 'active' : ''}`}
            onClick={() => setInspectorOpen((o) => !o)}
          >
            <PanelRight size={15} />
            Inspektør
          </button>
        </div>
      </header>

      {/* Bottom Event & Natural Language Simulator */}
      <EventBar
        isThinking={isThinking}
        inspectorOpen={inspectorOpen}
        ambientPulseEnabled={ambientPulseEnabled}
        onToggleAmbientPulse={setAmbientPulseEnabled}
        expressionScale={expressionScale}
        onCycleExpressionScale={handleCycleExpressionScale}
        onSubmitEvent={(text, kind) => void triggerEvent(text, kind)}
        internalThought={internalThought}
        activePhaseLabel={activePhaseLabel}
      />

      {/* Collapsible Inspector */}
      {inspectorOpen && (
        <InspectorPanel
          activeTab={inspectorTab}
          onChangeTab={setInspectorTab}
          personality={DEFAULT_PERSONALITY}
          emotion={emotion}
          memory={memory}
          appearance={appearance}
          onChangeAppearance={setAppearance}
          resetEpoch={resetEpoch}
          onResetAll={handleResetAllToNeutral}
          livePose={livePose}
          manualMode={manualMode}
          manualOverride={manualOverride}
          onToggleManualMode={setManualMode}
          onUpdateManualOverride={setManualOverride}
          apiKey={apiKey}
          onChangeApiKey={handleApiKeyChange}
          model={model}
          onChangeModel={handleModelChange}
          latestReaction={latestReaction}
          brainError={brainError}
        />
      )}
    </div>
  );
}

export default App;
