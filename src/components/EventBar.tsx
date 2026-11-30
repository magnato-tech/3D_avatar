import { useState } from 'react';
import { Send, Sparkles } from 'lucide-react';

export interface QuickEvent {
  label: string;
  text: string;
  kind: 'environment_event' | 'user_speech';
}

const QUICK_EVENTS: QuickEvent[] = [
  {
    label: 'Plutselig lyd (høyre)',
    text: 'Et glass knuser plutselig i gulvet rett til høyre for deg.',
    kind: 'environment_event',
  },
  {
    label: 'Varmt kompliment',
    text: 'Du er utrolig oppmerksom og behagelig å snakke med!',
    kind: 'user_speech',
  },
  {
    label: 'Merkelig spørsmål',
    text: 'Hva tror du egentlig drømmer er laget av?',
    kind: 'user_speech',
  },
  {
    label: 'Dårlig nyhet',
    text: 'Jeg fikk en skikkelig trist beskjed i dag og føler meg litt tung.',
    kind: 'user_speech',
  },
  {
    label: 'Noen kommer inn',
    text: 'Døren åpner seg stille til venstre og en god venn titter inn.',
    kind: 'environment_event',
  },
];

interface EventBarProps {
  isThinking: boolean;
  inspectorOpen: boolean;
  ambientPulseEnabled: boolean;
  onToggleAmbientPulse: (enabled: boolean) => void;
  onSubmitEvent: (text: string, kind: 'user_speech' | 'environment_event') => void;
  internalThought: string | null;
  activePhaseLabel: string | null;
}

export function EventBar({
  isThinking,
  inspectorOpen,
  ambientPulseEnabled,
  onToggleAmbientPulse,
  onSubmitEvent,
  internalThought,
  activePhaseLabel,
}: EventBarProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isThinking) return;
    onSubmitEvent(trimmed, 'user_speech');
    setInput('');
  };

  return (
    <div className={`bottom-dock ${inspectorOpen ? 'shifted' : ''}`}>
      {(internalThought || activePhaseLabel) && (
        <div className="thought-bubble glass">
          <Sparkles size={14} color="#7aa7ff" style={{ flexShrink: 0 }} />
          <span>{internalThought}</span>
          {activePhaseLabel && <span className="thought-phase">{activePhaseLabel}</span>}
        </div>
      )}

      <div className="event-panel glass">
        <div className="chips-row">
          {QUICK_EVENTS.map((ev) => (
            <button
              key={ev.label}
              type="button"
              className="chip-btn"
              disabled={isThinking}
              onClick={() => onSubmitEvent(ev.text, ev.kind)}
            >
              {ev.label}
            </button>
          ))}
          <label className="pulse-toggle" title="La Nova spontant observere stillhet og omgivelser med jevne mellomrom">
            <input
              type="checkbox"
              checked={ambientPulseEnabled}
              onChange={(e) => onToggleAmbientPulse(e.target.checked)}
            />
            Autonom puls
          </label>
        </div>

        <form className="input-row" onSubmit={handleSubmit}>
          <input
            type="text"
            className="event-input"
            placeholder="Beskriv en hendelse i omgivelsene eller si noe til Nova…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isThinking}
          />
          <button type="submit" className="send-btn" disabled={isThinking || !input.trim()}>
            <Send size={14} />
            {isThinking ? 'Tenker…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
