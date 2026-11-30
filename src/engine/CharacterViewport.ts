import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  CharacterAppearance,
  EmotionalState,
  FacialHeadPose,
  PartialFacialHeadPose,
  ReactionPlan,
} from '../types/character';
import { createDefaultAppearance, createNeutralPose } from '../types/character';
import { AppearanceSculptor } from './AppearanceSculptor';
import { AutonomicSystem } from './AutonomicSystem';
import { RigController } from './RigController';
import { SpringBank } from './SpringDynamics';

type ChannelKey =
  | 'eye.gazeX'
  | 'eye.gazeY'
  | 'lid.blinkL'
  | 'lid.blinkR'
  | 'lid.wideL'
  | 'lid.wideR'
  | 'lid.squintL'
  | 'lid.squintR'
  | 'brow.innerUp'
  | 'brow.outerUpL'
  | 'brow.outerUpR'
  | 'brow.downL'
  | 'brow.downR'
  | 'cheek.squintL'
  | 'cheek.squintR'
  | 'cheek.puff'
  | 'cheek.noseSneer'
  | 'lip.smileL'
  | 'lip.smileR'
  | 'lip.frownL'
  | 'lip.frownR'
  | 'lip.jawOpen'
  | 'lip.pucker'
  | 'lip.funnel'
  | 'lip.press'
  | 'lip.stretch'
  | 'lip.shrugLower'
  | 'head.yaw'
  | 'head.pitch'
  | 'head.roll';

interface ActiveReaction {
  plan: ReactionPlan;
  elapsedMs: number;
  triggeredBlinkPhases: Set<number>;
}

export interface ViewportCallbacks {
  onLoaded?: () => void;
  onError?: (message: string) => void;
  onPoseSample?: (pose: FacialHeadPose, activePhaseLabel: string | null) => void;
}

export class CharacterViewport {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmrem: THREE.PMREMGenerator;

  private headPivot = new THREE.Group();
  private rig = new RigController();
  private sculptor = new AppearanceSculptor();
  private autonomic = new AutonomicSystem();
  private springs = new SpringBank<ChannelKey>();

  private currentEmotion: EmotionalState;
  private currentAppearance: CharacterAppearance = createDefaultAppearance();
  private activeReaction: ActiveReaction | null = null;
  private manualOverride: PartialFacialHeadPose | null = null;
  private expressionScale = 1;

  private callbacks: ViewportCallbacks;
  private rafId = 0;
  private lastTime = performance.now();
  private lastSampleSent = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, initialEmotion: EmotionalState, callbacks: ViewportCallbacks = {}) {
    this.container = container;
    this.currentEmotion = initialEmotion;
    this.callbacks = callbacks;

    this.initSprings();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 20);
    this.camera.position.set(0, 0.04, 0.62);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.02, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.42;
    this.controls.maxDistance = 1.05;
    this.controls.minPolarAngle = Math.PI * 0.32;
    this.controls.maxPolarAngle = Math.PI * 0.68;
    this.controls.minAzimuthAngle = -Math.PI * 0.38;
    this.controls.maxAzimuthAngle = Math.PI * 0.38;
    this.controls.update();

    this.setupLighting();
    this.scene.add(this.headPivot);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.loadModel();
    this.animate();
  }

  private initSprings(): void {
    this.springs.define('eye.gazeX', 0, 22, 0.95);
    this.springs.define('eye.gazeY', 0, 22, 0.95);
    this.springs.define('lid.blinkL', 0, 30, 0.98);
    this.springs.define('lid.blinkR', 0, 30, 0.98);
    this.springs.define('lid.wideL', 0, 14, 1.0);
    this.springs.define('lid.wideR', 0, 14, 1.0);
    this.springs.define('lid.squintL', 0, 12, 1.0);
    this.springs.define('lid.squintR', 0, 12, 1.0);

    this.springs.define('brow.innerUp', 0, 10, 1.0);
    this.springs.define('brow.outerUpL', 0, 10, 1.0);
    this.springs.define('brow.outerUpR', 0, 10, 1.0);
    this.springs.define('brow.downL', 0, 10, 1.0);
    this.springs.define('brow.downR', 0, 10, 1.0);
    this.springs.define('cheek.squintL', 0, 9.5, 1.0);
    this.springs.define('cheek.squintR', 0, 9.5, 1.0);
    this.springs.define('cheek.puff', 0, 8.5, 1.0);
    this.springs.define('cheek.noseSneer', 0, 11, 1.0);

    this.springs.define('lip.smileL', 0, 10.5, 1.0);
    this.springs.define('lip.smileR', 0, 10.5, 1.0);
    this.springs.define('lip.frownL', 0, 9.5, 1.0);
    this.springs.define('lip.frownR', 0, 9.5, 1.0);
    this.springs.define('lip.jawOpen', 0, 12, 0.96);
    this.springs.define('lip.pucker', 0, 10, 1.0);
    this.springs.define('lip.funnel', 0, 11, 1.0);
    this.springs.define('lip.press', 0, 10, 1.0);
    this.springs.define('lip.stretch', 0, 10.5, 1.0);
    this.springs.define('lip.shrugLower', 0, 9.5, 1.0);

    this.springs.define('head.yaw', 0, 6.2, 0.94);
    this.springs.define('head.pitch', 0, 6.0, 0.94);
    this.springs.define('head.roll', 0, 5.6, 0.94);
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xdbe8ff, 0x222634, 0.75);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1e0, 1.85);
    key.position.set(1.2, 1.4, 1.6);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xa8c8ff, 0.75);
    fill.position.set(-1.5, 0.4, 1.0);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight(0x88b4ff, 1.25);
    rim.position.set(-0.9, 1.2, -1.6);
    this.scene.add(rim);
  }

  private loadModel(): void {
    const ktx2Loader = new KTX2Loader()
      .setTranscoderPath('/basis/')
      .detectSupport(this.renderer);

    const gltfLoader = new GLTFLoader()
      .setKTX2Loader(ktx2Loader)
      .setMeshoptDecoder(MeshoptDecoder);

    gltfLoader.load(
      '/models/facecap.glb',
      (gltf) => {
        if (this.disposed) return;

        const model = gltf.scene;

        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            const parentName = mesh.parent?.name ?? '';
            const mat = mesh.material as THREE.MeshStandardMaterial;

            if (parentName === 'eyeLeft' || parentName === 'eyeRight') {
              if (mat) {
                mat.roughness = 0.12;
                mat.metalness = 0.05;
                mat.envMapIntensity = 1.4;
              }
            } else if (mesh.morphTargetDictionary) {
              if (mat) {
                mat.roughness = 0.56;
                mat.metalness = 0.02;
                mat.envMapIntensity = 0.75;
              }
            }
          }
        });

        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const targetHeight = 0.32;
        if (rawSize.y > 0.0001) {
          const uniformScale = targetHeight / rawSize.y;
          model.scale.multiplyScalar(uniformScale);
        }

        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = scaledBox.getCenter(new THREE.Vector3());
        model.position.sub(center);
        model.position.y += 0.015;

        this.headPivot.add(model);
        this.rig.bind(this.headPivot);
        this.sculptor.bind(this.headPivot, model);
        this.sculptor.apply(this.currentAppearance);

        ktx2Loader.dispose();
        this.callbacks.onLoaded?.();
      },
      undefined,
      (err) => {
        console.error('Failed to load facecap.glb:', err);
        this.callbacks.onError?.('Kunne ikke laste 3D-modellen (facecap.glb).');
      }
    );
  }

  public setEmotion(emotion: EmotionalState): void {
    this.currentEmotion = { ...emotion };
  }

  public playReaction(plan: ReactionPlan): void {
    this.activeReaction = {
      plan,
      elapsedMs: 0,
      triggeredBlinkPhases: new Set<number>(),
    };
  }

  public setManualOverride(override: PartialFacialHeadPose | null): void {
    this.manualOverride = override;
  }

  public setExpressionScale(scale: number): void {
    this.expressionScale = Math.min(5, Math.max(1, scale));
  }

  public setAppearance(appearance: CharacterAppearance): void {
    this.currentAppearance = { ...appearance };
    this.sculptor.apply(this.currentAppearance);
  }

  public triggerBlink(): void {
    this.autonomic.triggerBlink();
  }

  public resetCamera(): void {
    this.camera.position.set(0, 0.04, 0.62);
    this.controls.target.set(0, 0.02, 0);
    this.controls.update();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private evaluateReaction(dtMs: number): { pose: PartialFacialHeadPose | null; phaseLabel: string | null } {
    if (!this.activeReaction) return { pose: null, phaseLabel: null };

    this.activeReaction.elapsedMs += dtMs;
    const { plan, elapsedMs, triggeredBlinkPhases } = this.activeReaction;
    const phases = plan.phases;

    if (!phases.length) {
      this.activeReaction = null;
      return { pose: null, phaseLabel: null };
    }

    let activeIdx = -1;
    let totalEndMs = 0;
    for (let i = 0; i < phases.length; i++) {
      const p = phases[i];
      const endMs = p.atMs + p.durationMs;
      if (endMs > totalEndMs) totalEndMs = endMs;
      if (elapsedMs >= p.atMs && elapsedMs <= endMs) {
        activeIdx = i;
      }
    }

    if (elapsedMs > totalEndMs + 900) {
      this.activeReaction = null;
      return { pose: null, phaseLabel: null };
    }

    if (activeIdx === -1) {
      let lastStarted = -1;
      for (let i = 0; i < phases.length; i++) {
        if (elapsedMs >= phases[i].atMs) lastStarted = i;
      }
      if (lastStarted === -1) return { pose: null, phaseLabel: null };
      const tailProgress = Math.min(1, Math.max(0, (elapsedMs - totalEndMs) / 900));
      const fade = 1 - tailProgress;
      return {
        pose: this.scalePartialPose(phases[lastStarted].pose, fade),
        phaseLabel: tailProgress < 0.7 ? 'Faller til ro…' : null,
      };
    }

    const phase = phases[activeIdx];
    if (phase.triggerBlink && !triggeredBlinkPhases.has(activeIdx)) {
      triggeredBlinkPhases.add(activeIdx);
      this.autonomic.triggerBlink();
    }

    return {
      pose: phase.pose,
      phaseLabel: phase.label,
    };
  }

  private scalePartialPose(pose: PartialFacialHeadPose, scale: number): PartialFacialHeadPose {
    const scaleObj = <T extends Record<string, number | undefined>>(obj?: T): T | undefined => {
      if (!obj) return undefined;
      const out: Record<string, number | undefined> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'number') out[k] = v * scale;
      }
      return out as T;
    };
    return {
      eyes: scaleObj(pose.eyes),
      eyelids: scaleObj(pose.eyelids),
      eyebrows: scaleObj(pose.eyebrows),
      cheeks: scaleObj(pose.cheeks),
      lipsJaw: scaleObj(pose.lipsJaw),
      head: scaleObj(pose.head),
    };
  }

  private mergePose(base: FacialHeadPose, reaction: PartialFacialHeadPose | null, manual: PartialFacialHeadPose | null): FacialHeadPose {
    const out: FacialHeadPose = {
      eyes: { ...base.eyes },
      eyelids: { ...base.eyelids },
      eyebrows: { ...base.eyebrows },
      cheeks: { ...base.cheeks },
      lipsJaw: { ...base.lipsJaw },
      head: { ...base.head },
    };

    if (reaction) {
      if (reaction.eyes?.gazeX !== undefined) out.eyes.gazeX = reaction.eyes.gazeX + base.eyes.gazeX * 0.15;
      if (reaction.eyes?.gazeY !== undefined) out.eyes.gazeY = reaction.eyes.gazeY + base.eyes.gazeY * 0.15;

      if (reaction.eyelids) {
        if (reaction.eyelids.blinkL !== undefined) out.eyelids.blinkL = Math.max(out.eyelids.blinkL, reaction.eyelids.blinkL);
        if (reaction.eyelids.blinkR !== undefined) out.eyelids.blinkR = Math.max(out.eyelids.blinkR, reaction.eyelids.blinkR);
        if (reaction.eyelids.wideL !== undefined) out.eyelids.wideL = reaction.eyelids.wideL;
        if (reaction.eyelids.wideR !== undefined) out.eyelids.wideR = reaction.eyelids.wideR;
        if (reaction.eyelids.squintL !== undefined) out.eyelids.squintL = reaction.eyelids.squintL;
        if (reaction.eyelids.squintR !== undefined) out.eyelids.squintR = reaction.eyelids.squintR;
      }

      if (reaction.eyebrows) {
        if (reaction.eyebrows.innerUp !== undefined) out.eyebrows.innerUp = reaction.eyebrows.innerUp;
        if (reaction.eyebrows.outerUpL !== undefined) out.eyebrows.outerUpL = reaction.eyebrows.outerUpL;
        if (reaction.eyebrows.outerUpR !== undefined) out.eyebrows.outerUpR = reaction.eyebrows.outerUpR;
        if (reaction.eyebrows.downL !== undefined) out.eyebrows.downL = reaction.eyebrows.downL;
        if (reaction.eyebrows.downR !== undefined) out.eyebrows.downR = reaction.eyebrows.downR;
      }

      if (reaction.cheeks) {
        if (reaction.cheeks.squintL !== undefined) out.cheeks.squintL = reaction.cheeks.squintL;
        if (reaction.cheeks.squintR !== undefined) out.cheeks.squintR = reaction.cheeks.squintR;
        if (reaction.cheeks.puff !== undefined) out.cheeks.puff = reaction.cheeks.puff;
        if (reaction.cheeks.noseSneer !== undefined) out.cheeks.noseSneer = reaction.cheeks.noseSneer;
      }

      if (reaction.lipsJaw) {
        if (reaction.lipsJaw.smileL !== undefined) out.lipsJaw.smileL = reaction.lipsJaw.smileL;
        if (reaction.lipsJaw.smileR !== undefined) out.lipsJaw.smileR = reaction.lipsJaw.smileR;
        if (reaction.lipsJaw.frownL !== undefined) out.lipsJaw.frownL = reaction.lipsJaw.frownL;
        if (reaction.lipsJaw.frownR !== undefined) out.lipsJaw.frownR = reaction.lipsJaw.frownR;
        if (reaction.lipsJaw.jawOpen !== undefined) out.lipsJaw.jawOpen = reaction.lipsJaw.jawOpen;
        if (reaction.lipsJaw.pucker !== undefined) out.lipsJaw.pucker = reaction.lipsJaw.pucker;
        if (reaction.lipsJaw.funnel !== undefined) out.lipsJaw.funnel = reaction.lipsJaw.funnel;
        if (reaction.lipsJaw.press !== undefined) out.lipsJaw.press = reaction.lipsJaw.press;
        if (reaction.lipsJaw.stretch !== undefined) out.lipsJaw.stretch = reaction.lipsJaw.stretch;
        if (reaction.lipsJaw.shrugLower !== undefined) out.lipsJaw.shrugLower = reaction.lipsJaw.shrugLower;
      }

      if (reaction.head) {
        if (reaction.head.yaw !== undefined) out.head.yaw = reaction.head.yaw + base.head.yaw * 0.25;
        if (reaction.head.pitch !== undefined) out.head.pitch = reaction.head.pitch + base.head.pitch * 0.35;
        if (reaction.head.roll !== undefined) out.head.roll = reaction.head.roll + base.head.roll * 0.25;
      }
    }

    if (manual) {
      if (manual.eyes?.gazeX !== undefined) out.eyes.gazeX = manual.eyes.gazeX;
      if (manual.eyes?.gazeY !== undefined) out.eyes.gazeY = manual.eyes.gazeY;
      if (manual.eyelids?.wideL !== undefined) out.eyelids.wideL = manual.eyelids.wideL;
      if (manual.eyelids?.wideR !== undefined) out.eyelids.wideR = manual.eyelids.wideR;
      if (manual.eyelids?.squintL !== undefined) out.eyelids.squintL = manual.eyelids.squintL;
      if (manual.eyelids?.squintR !== undefined) out.eyelids.squintR = manual.eyelids.squintR;
      if (manual.eyebrows?.innerUp !== undefined) out.eyebrows.innerUp = manual.eyebrows.innerUp;
      if (manual.eyebrows?.outerUpL !== undefined) out.eyebrows.outerUpL = manual.eyebrows.outerUpL;
      if (manual.eyebrows?.outerUpR !== undefined) out.eyebrows.outerUpR = manual.eyebrows.outerUpR;
      if (manual.eyebrows?.downL !== undefined) out.eyebrows.downL = manual.eyebrows.downL;
      if (manual.eyebrows?.downR !== undefined) out.eyebrows.downR = manual.eyebrows.downR;
      if (manual.cheeks?.squintL !== undefined) out.cheeks.squintL = manual.cheeks.squintL;
      if (manual.cheeks?.squintR !== undefined) out.cheeks.squintR = manual.cheeks.squintR;
      if (manual.cheeks?.puff !== undefined) out.cheeks.puff = manual.cheeks.puff;
      if (manual.lipsJaw?.smileL !== undefined) out.lipsJaw.smileL = manual.lipsJaw.smileL;
      if (manual.lipsJaw?.smileR !== undefined) out.lipsJaw.smileR = manual.lipsJaw.smileR;
      if (manual.lipsJaw?.frownL !== undefined) out.lipsJaw.frownL = manual.lipsJaw.frownL;
      if (manual.lipsJaw?.frownR !== undefined) out.lipsJaw.frownR = manual.lipsJaw.frownR;
      if (manual.lipsJaw?.jawOpen !== undefined) out.lipsJaw.jawOpen = manual.lipsJaw.jawOpen;
      if (manual.lipsJaw?.pucker !== undefined) out.lipsJaw.pucker = manual.lipsJaw.pucker;
      if (manual.head?.yaw !== undefined) out.head.yaw = manual.head.yaw;
      if (manual.head?.pitch !== undefined) out.head.pitch = manual.head.pitch;
      if (manual.head?.roll !== undefined) out.head.roll = manual.head.roll;
    }

    return out;
  }

  private applyExpressionScale(pose: FacialHeadPose, scale: number): FacialHeadPose {
    if (scale <= 1.001) return pose;
    // Scale facial expression channels 1x..5x (keeping blink within natural [0,1] and gaze within [-1,1])
    const headScale = 1 + (scale - 1) * 0.45;
    return {
      eyes: {
        gazeX: Math.max(-1, Math.min(1, pose.eyes.gazeX * (1 + (scale - 1) * 0.2))),
        gazeY: Math.max(-1, Math.min(1, pose.eyes.gazeY * (1 + (scale - 1) * 0.2))),
      },
      eyelids: {
        blinkL: pose.eyelids.blinkL,
        blinkR: pose.eyelids.blinkR,
        wideL: pose.eyelids.wideL * scale,
        wideR: pose.eyelids.wideR * scale,
        squintL: pose.eyelids.squintL * scale,
        squintR: pose.eyelids.squintR * scale,
      },
      eyebrows: {
        innerUp: pose.eyebrows.innerUp * scale,
        outerUpL: pose.eyebrows.outerUpL * scale,
        outerUpR: pose.eyebrows.outerUpR * scale,
        downL: pose.eyebrows.downL * scale,
        downR: pose.eyebrows.downR * scale,
      },
      cheeks: {
        squintL: pose.cheeks.squintL * scale,
        squintR: pose.cheeks.squintR * scale,
        puff: pose.cheeks.puff * scale,
        noseSneer: pose.cheeks.noseSneer * scale,
      },
      lipsJaw: {
        smileL: pose.lipsJaw.smileL * scale,
        smileR: pose.lipsJaw.smileR * scale,
        frownL: pose.lipsJaw.frownL * scale,
        frownR: pose.lipsJaw.frownR * scale,
        jawOpen: pose.lipsJaw.jawOpen * scale,
        pucker: pose.lipsJaw.pucker * scale,
        funnel: pose.lipsJaw.funnel * scale,
        press: pose.lipsJaw.press * scale,
        stretch: pose.lipsJaw.stretch * scale,
        shrugLower: pose.lipsJaw.shrugLower * scale,
      },
      head: {
        yaw: pose.head.yaw * headScale,
        pitch: pose.head.pitch * headScale,
        roll: pose.head.roll * headScale,
      },
    };
  }

  private setSpringTargets(target: FacialHeadPose): void {
    this.springs.setTarget('eye.gazeX', target.eyes.gazeX);
    this.springs.setTarget('eye.gazeY', target.eyes.gazeY);
    this.springs.setTarget('lid.blinkL', target.eyelids.blinkL);
    this.springs.setTarget('lid.blinkR', target.eyelids.blinkR);
    this.springs.setTarget('lid.wideL', target.eyelids.wideL);
    this.springs.setTarget('lid.wideR', target.eyelids.wideR);
    this.springs.setTarget('lid.squintL', target.eyelids.squintL);
    this.springs.setTarget('lid.squintR', target.eyelids.squintR);
    this.springs.setTarget('brow.innerUp', target.eyebrows.innerUp);
    this.springs.setTarget('brow.outerUpL', target.eyebrows.outerUpL);
    this.springs.setTarget('brow.outerUpR', target.eyebrows.outerUpR);
    this.springs.setTarget('brow.downL', target.eyebrows.downL);
    this.springs.setTarget('brow.downR', target.eyebrows.downR);
    this.springs.setTarget('cheek.squintL', target.cheeks.squintL);
    this.springs.setTarget('cheek.squintR', target.cheeks.squintR);
    this.springs.setTarget('cheek.puff', target.cheeks.puff);
    this.springs.setTarget('cheek.noseSneer', target.cheeks.noseSneer);
    this.springs.setTarget('lip.smileL', target.lipsJaw.smileL);
    this.springs.setTarget('lip.smileR', target.lipsJaw.smileR);
    this.springs.setTarget('lip.frownL', target.lipsJaw.frownL);
    this.springs.setTarget('lip.frownR', target.lipsJaw.frownR);
    this.springs.setTarget('lip.jawOpen', target.lipsJaw.jawOpen);
    this.springs.setTarget('lip.pucker', target.lipsJaw.pucker);
    this.springs.setTarget('lip.funnel', target.lipsJaw.funnel);
    this.springs.setTarget('lip.press', target.lipsJaw.press);
    this.springs.setTarget('lip.stretch', target.lipsJaw.stretch);
    this.springs.setTarget('lip.shrugLower', target.lipsJaw.shrugLower);
    this.springs.setTarget('head.yaw', target.head.yaw);
    this.springs.setTarget('head.pitch', target.head.pitch);
    this.springs.setTarget('head.roll', target.head.roll);
  }

  private readSmoothedPose(): FacialHeadPose {
    const pose = createNeutralPose();
    pose.eyes.gazeX = this.springs.get('eye.gazeX');
    pose.eyes.gazeY = this.springs.get('eye.gazeY');
    pose.eyelids.blinkL = this.springs.get('lid.blinkL');
    pose.eyelids.blinkR = this.springs.get('lid.blinkR');
    pose.eyelids.wideL = this.springs.get('lid.wideL');
    pose.eyelids.wideR = this.springs.get('lid.wideR');
    pose.eyelids.squintL = this.springs.get('lid.squintL');
    pose.eyelids.squintR = this.springs.get('lid.squintR');
    pose.eyebrows.innerUp = this.springs.get('brow.innerUp');
    pose.eyebrows.outerUpL = this.springs.get('brow.outerUpL');
    pose.eyebrows.outerUpR = this.springs.get('brow.outerUpR');
    pose.eyebrows.downL = this.springs.get('brow.downL');
    pose.eyebrows.downR = this.springs.get('brow.downR');
    pose.cheeks.squintL = this.springs.get('cheek.squintL');
    pose.cheeks.squintR = this.springs.get('cheek.squintR');
    pose.cheeks.puff = this.springs.get('cheek.puff');
    pose.cheeks.noseSneer = this.springs.get('cheek.noseSneer');
    pose.lipsJaw.smileL = this.springs.get('lip.smileL');
    pose.lipsJaw.smileR = this.springs.get('lip.smileR');
    pose.lipsJaw.frownL = this.springs.get('lip.frownL');
    pose.lipsJaw.frownR = this.springs.get('lip.frownR');
    pose.lipsJaw.jawOpen = this.springs.get('lip.jawOpen');
    pose.lipsJaw.pucker = this.springs.get('lip.pucker');
    pose.lipsJaw.funnel = this.springs.get('lip.funnel');
    pose.lipsJaw.press = this.springs.get('lip.press');
    pose.lipsJaw.stretch = this.springs.get('lip.stretch');
    pose.lipsJaw.shrugLower = this.springs.get('lip.shrugLower');
    pose.head.yaw = this.springs.get('head.yaw');
    pose.head.pitch = this.springs.get('head.pitch');
    pose.head.roll = this.springs.get('head.roll');
    return pose;
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    const basePose = this.autonomic.update(dt, this.currentEmotion);
    const { pose: reactionPose, phaseLabel } = this.evaluateReaction(dt * 1000);
    const mergedPose = this.mergePose(basePose, reactionPose, this.manualOverride);
    const targetPose = this.applyExpressionScale(mergedPose, this.expressionScale);

    this.setSpringTargets(targetPose);
    this.springs.stepAll(dt);
    const smoothedPose = this.readSmoothedPose();

    this.rig.apply(smoothedPose);

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.callbacks.onPoseSample && now - this.lastSampleSent > 85) {
      this.lastSampleSent = now;
      this.callbacks.onPoseSample(smoothedPose, phaseLabel);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
