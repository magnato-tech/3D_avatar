import { useEffect, useRef } from 'react';
import { CharacterViewport } from '../engine/CharacterViewport';
import type {
  CharacterAppearance,
  EmotionalState,
  FacialHeadPose,
  PartialFacialHeadPose,
  ReactionPlan,
} from '../types/character';

interface ViewportCanvasProps {
  emotion: EmotionalState;
  latestReaction: ReactionPlan | null;
  manualOverride: PartialFacialHeadPose | null;
  expressionScale: number;
  appearance: CharacterAppearance;
  viewportRef: React.MutableRefObject<CharacterViewport | null>;
  onLoaded: () => void;
  onError: (msg: string) => void;
  onPoseSample: (pose: FacialHeadPose, activePhaseLabel: string | null) => void;
}

export function ViewportCanvas({
  emotion,
  latestReaction,
  manualOverride,
  expressionScale,
  appearance,
  viewportRef,
  onLoaded,
  onError,
  onPoseSample,
}: ViewportCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastPlayedIdRef = useRef<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const vp = new CharacterViewport(el, emotion, {
      onLoaded,
      onError,
      onPoseSample,
    });
    viewportRef.current = vp;

    return () => {
      vp.dispose();
      viewportRef.current = null;
    };
    // Intentionally mount Three.js engine once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    viewportRef.current?.setEmotion(emotion);
  }, [emotion, viewportRef]);

  useEffect(() => {
    if (latestReaction && latestReaction.id !== lastPlayedIdRef.current) {
      lastPlayedIdRef.current = latestReaction.id;
      viewportRef.current?.playReaction(latestReaction);
    }
  }, [latestReaction, viewportRef]);

  useEffect(() => {
    viewportRef.current?.setManualOverride(manualOverride);
  }, [manualOverride, viewportRef]);

  useEffect(() => {
    viewportRef.current?.setExpressionScale(expressionScale);
  }, [expressionScale, viewportRef]);

  useEffect(() => {
    viewportRef.current?.setAppearance(appearance);
  }, [appearance, viewportRef]);

  return <div ref={containerRef} className="viewport-layer" />;
}
