import type { EmotionalState, FacialHeadPose } from '../types/character';
import { createNeutralPose } from '../types/character';

/**
 * AutonomicSystem generates continuous, biological "aliveness" even when
 * no explicit event or AI reaction is occurring:
 * - Natural variable blinking (including occasional double-blinks & arousal scaling)
 * - Micro-saccades & thoughtful idle gaze drift
 * - Subtle breathing cadence affecting head pitch & micro-posture
 * - Persistent emotional baseline expression (so mood lingers visibly)
 */
export class AutonomicSystem {
  private elapsed = 0;

  // Blink state machine
  private nextBlinkIn = 2.4;
  private blinkPhase = 0; // 0 = idle, >0 = blinking timer
  private blinkDuration = 0.16;
  private pendingDoubleBlink = false;

  // Saccade / gaze drift state
  private nextSaccadeIn = 1.3;
  private idleGazeX = 0;
  private idleGazeY = 0;

  // Subtle head drift state
  private nextHeadDriftIn = 3.2;
  private idleHeadYaw = 0;
  private idleHeadPitch = 0;
  private idleHeadRoll = 0;

  public triggerBlink(): void {
    if (this.blinkPhase <= 0) {
      this.blinkPhase = 0.001;
      this.blinkDuration = 0.14 + Math.random() * 0.05;
    }
  }

  public update(dt: number, emotion: EmotionalState): FacialHeadPose {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;

    const pose = createNeutralPose();

    // 1. Natural blinking
    const blinkValue = this.updateBlink(clampedDt, emotion);
    pose.eyelids.blinkL = blinkValue;
    // Tiny biological asymmetry between left & right eyelids
    pose.eyelids.blinkR = Math.min(1, blinkValue * 0.985);

    // 2. Micro-saccades & idle gaze drift
    this.updateGaze(clampedDt, emotion);
    pose.eyes.gazeX = this.idleGazeX;
    pose.eyes.gazeY = this.idleGazeY;

    // 3. Breathing + subtle organic head drift
    this.updateHeadDrift(clampedDt, emotion);
    const breathFreq = 0.22 + emotion.arousal * 0.12 + emotion.tension * 0.08;
    const breath = Math.sin(this.elapsed * Math.PI * 2 * breathFreq);
    const microSway = Math.sin(this.elapsed * 0.43) * 0.8 + Math.cos(this.elapsed * 0.27) * 0.6;

    pose.head.yaw = this.idleHeadYaw + microSway;
    pose.head.pitch = this.idleHeadPitch + breath * 0.9;
    pose.head.roll = this.idleHeadRoll + Math.sin(this.elapsed * 0.31) * 0.7;

    // 4. Persistent emotional resting bias (subtle, credible, never frozen)
    const positive = Math.max(0, emotion.valence);
    const negative = Math.max(0, -emotion.valence);

    // Warmth & positive valence -> soft micro-smile and warm cheek lift
    const restingSmile = positive * 0.26 + emotion.warmth * 0.14;
    pose.lipsJaw.smileL += restingSmile;
    pose.lipsJaw.smileR += restingSmile * 0.94; // gentle natural asymmetry
    pose.cheeks.squintL += positive * 0.16 + emotion.warmth * 0.08;
    pose.cheeks.squintR += positive * 0.16 + emotion.warmth * 0.08;

    // Negative valence -> subtle frown and inner brow concern
    pose.lipsJaw.frownL += negative * 0.28;
    pose.lipsJaw.frownR += negative * 0.28;
    pose.eyebrows.innerUp += negative * 0.24 + emotion.curiosity * 0.16;

    // Curiosity -> slight head tilt & outer brow lift
    pose.head.roll += emotion.curiosity * 3.8;
    pose.eyebrows.outerUpL += emotion.curiosity * 0.15;
    pose.eyebrows.outerUpR += emotion.curiosity * 0.1;

    // Arousal -> slightly wider attentive eyes
    pose.eyelids.wideL += emotion.arousal * 0.18;
    pose.eyelids.wideR += emotion.arousal * 0.18;

    // Tension -> slight brow furrow, eye squint, lip press
    pose.eyebrows.downL += emotion.tension * 0.32;
    pose.eyebrows.downR += emotion.tension * 0.32;
    pose.eyelids.squintL += emotion.tension * 0.18;
    pose.eyelids.squintR += emotion.tension * 0.18;
    pose.lipsJaw.press += emotion.tension * 0.22;

    // Subtle breathing lip relaxation
    pose.lipsJaw.jawOpen += Math.max(0, breath) * 0.025 * (0.4 + emotion.arousal);

    return pose;
  }

  private updateBlink(dt: number, emotion: EmotionalState): number {
    if (this.blinkPhase > 0) {
      this.blinkPhase += dt;
      const t = this.blinkPhase / this.blinkDuration;
      if (t >= 1) {
        this.blinkPhase = 0;
        if (this.pendingDoubleBlink) {
          this.pendingDoubleBlink = false;
          this.nextBlinkIn = 0.14 + Math.random() * 0.08;
        } else {
          // Higher arousal/tension -> slightly more frequent blinks
          const baseMin = Math.max(1.6, 2.8 - emotion.tension * 0.9 - emotion.arousal * 0.5);
          const baseMax = Math.max(3.0, 5.8 - emotion.tension * 1.4);
          this.nextBlinkIn = baseMin + Math.random() * (baseMax - baseMin);
          this.pendingDoubleBlink = Math.random() < 0.14;
        }
        return 0;
      }
      // Fast close (first 38%), softer open (remaining 62%)
      if (t < 0.38) {
        const p = t / 0.38;
        return Math.sin(p * Math.PI * 0.5);
      } else {
        const p = (t - 0.38) / 0.62;
        return Math.cos(p * Math.PI * 0.5);
      }
    }

    this.nextBlinkIn -= dt;
    if (this.nextBlinkIn <= 0) {
      this.blinkPhase = 0.001;
      this.blinkDuration = 0.14 + Math.random() * 0.06;
    }
    return 0;
  }

  private updateGaze(dt: number, emotion: EmotionalState): void {
    this.nextSaccadeIn -= dt;
    if (this.nextSaccadeIn <= 0) {
      // Mostly maintain attentive near-viewer eye contact with occasional thoughtful glances
      const lookAwayChance = 0.28 + emotion.tension * 0.18 - emotion.warmth * 0.12;
      if (Math.random() < lookAwayChance) {
        this.idleGazeX = (Math.random() - 0.5) * 0.72;
        this.idleGazeY = (Math.random() - 0.42) * 0.42;
      } else {
        // Subtle micro-saccade around the viewer's eyes
        this.idleGazeX = (Math.random() - 0.5) * 0.16;
        this.idleGazeY = (Math.random() - 0.48) * 0.12;
      }

      const speedFactor = 1 - emotion.arousal * 0.35;
      this.nextSaccadeIn = (0.9 + Math.random() * 2.4) * speedFactor;
    }
  }

  private updateHeadDrift(dt: number, emotion: EmotionalState): void {
    this.nextHeadDriftIn -= dt;
    if (this.nextHeadDriftIn <= 0) {
      const range = 2.8 + emotion.curiosity * 3.0;
      this.idleHeadYaw = (Math.random() - 0.5) * range * 2;
      this.idleHeadPitch = (Math.random() - 0.48) * 3.2;
      this.idleHeadRoll = (Math.random() - 0.5) * 3.4;
      this.nextHeadDriftIn = 2.6 + Math.random() * 3.8;
    }
  }
}
