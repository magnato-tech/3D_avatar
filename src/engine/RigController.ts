import * as THREE from 'three';
import type { FacialHeadPose } from '../types/character';

/**
 * Extensible rig module interface.
 * The current prototype registers FaceMorphModule, EyeGazeModule, and HeadRigModule.
 * Future full-body expansion can register TorsoRigModule, ArmsRigModule, HandsRigModule, etc.
 * without modifying the core animation or AI brain pipeline.
 */
export interface RigModule {
  readonly id: string;
  bind(root: THREE.Object3D): void;
  apply(pose: FacialHeadPose): void;
}

const clampRange = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/**
 * Drives the 52 ARKit-compatible facial morph targets on facecap.glb's head mesh.
 */
export class FaceMorphModule implements RigModule {
  public readonly id = 'face-morphs';
  private headMesh: THREE.Mesh | null = null;
  private dict: Record<string, number> = {};

  public bind(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          this.headMesh = mesh;
          this.dict = mesh.morphTargetDictionary;
        }
      }
    });
  }

  private setMorph(name: string, value: number, maxLimit = 2.6): void {
    if (!this.headMesh || !this.headMesh.morphTargetInfluences) return;
    const idx = this.dict[name];
    if (idx !== undefined) {
      this.headMesh.morphTargetInfluences[idx] = clampRange(value, 0, maxLimit);
    }
  }

  public apply(pose: FacialHeadPose): void {
    if (!this.headMesh) return;

    const gx = clampRange(pose.eyes.gazeX, -1, 1);
    const gy = clampRange(pose.eyes.gazeY, -1, 1);

    // Keep eyelid blink strictly within [0, 1] so eyelids never invert
    this.setMorph('eyeBlink_L', pose.eyelids.blinkL, 1.0);
    this.setMorph('eyeBlink_R', pose.eyelids.blinkR, 1.0);
    this.setMorph('eyeWide_L', pose.eyelids.wideL, 2.2);
    this.setMorph('eyeWide_R', pose.eyelids.wideR, 2.2);
    this.setMorph('eyeSquint_L', pose.eyelids.squintL, 2.0);
    this.setMorph('eyeSquint_R', pose.eyelids.squintR, 2.0);

    this.setMorph('eyeLookUp_L', Math.max(0, gy) * 0.75);
    this.setMorph('eyeLookUp_R', Math.max(0, gy) * 0.75);
    this.setMorph('eyeLookDown_L', Math.max(0, -gy) * 0.75);
    this.setMorph('eyeLookDown_R', Math.max(0, -gy) * 0.75);
    this.setMorph('eyeLookOut_L', Math.max(0, gx) * 0.65);
    this.setMorph('eyeLookIn_R', Math.max(0, gx) * 0.65);
    this.setMorph('eyeLookIn_L', Math.max(0, -gx) * 0.65);
    this.setMorph('eyeLookOut_R', Math.max(0, -gx) * 0.65);

    this.setMorph('browInnerUp', pose.eyebrows.innerUp);
    this.setMorph('browOuterUp_L', pose.eyebrows.outerUpL);
    this.setMorph('browOuterUp_R', pose.eyebrows.outerUpR);
    this.setMorph('browDown_L', pose.eyebrows.downL);
    this.setMorph('browDown_R', pose.eyebrows.downR);

    this.setMorph('cheekSquint_L', pose.cheeks.squintL);
    this.setMorph('cheekSquint_R', pose.cheeks.squintR);
    this.setMorph('cheekPuff', pose.cheeks.puff);
    this.setMorph('noseSneer_L', pose.cheeks.noseSneer);
    this.setMorph('noseSneer_R', pose.cheeks.noseSneer);

    this.setMorph('mouthSmile_L', pose.lipsJaw.smileL);
    this.setMorph('mouthSmile_R', pose.lipsJaw.smileR);
    this.setMorph('mouthFrown_L', pose.lipsJaw.frownL);
    this.setMorph('mouthFrown_R', pose.lipsJaw.frownR);
    this.setMorph('jawOpen', pose.lipsJaw.jawOpen);
    this.setMorph('mouthPucker', pose.lipsJaw.pucker);
    this.setMorph('mouthFunnel', pose.lipsJaw.funnel);
    this.setMorph('mouthPress_L', pose.lipsJaw.press);
    this.setMorph('mouthPress_R', pose.lipsJaw.press);
    this.setMorph('mouthStretch_L', pose.lipsJaw.stretch);
    this.setMorph('mouthStretch_R', pose.lipsJaw.stretch);
    this.setMorph('mouthShrugLower', pose.lipsJaw.shrugLower);
  }
}

/**
 * Physically rotates the eyeball meshes (eyeLeft / eyeRight) for lifelike eye contact and saccades.
 */
export class EyeGazeModule implements RigModule {
  public readonly id = 'eye-gaze';
  private eyeLeft: THREE.Object3D | null = null;
  private eyeRight: THREE.Object3D | null = null;
  private baseLeftRot = new THREE.Euler();
  private baseRightRot = new THREE.Euler();

  public bind(root: THREE.Object3D): void {
    this.eyeLeft = root.getObjectByName('grp_eyeLeft') ?? root.getObjectByName('eyeLeft') ?? null;
    this.eyeRight = root.getObjectByName('grp_eyeRight') ?? root.getObjectByName('eyeRight') ?? null;
    if (this.eyeLeft) this.baseLeftRot.copy(this.eyeLeft.rotation);
    if (this.eyeRight) this.baseRightRot.copy(this.eyeRight.rotation);
  }

  public apply(pose: FacialHeadPose): void {
    const maxYawRad = THREE.MathUtils.degToRad(22);
    const maxPitchRad = THREE.MathUtils.degToRad(15);
    const yaw = clampRange(pose.eyes.gazeX, -1, 1) * maxYawRad;
    const pitch = -clampRange(pose.eyes.gazeY, -1, 1) * maxPitchRad;

    if (this.eyeLeft) {
      this.eyeLeft.rotation.set(this.baseLeftRot.x + pitch, this.baseLeftRot.y + yaw, this.baseLeftRot.z);
    }
    if (this.eyeRight) {
      this.eyeRight.rotation.set(this.baseRightRot.x + pitch, this.baseRightRot.y + yaw, this.baseRightRot.z);
    }
  }
}

/**
 * Rotates the head pivot with natural yaw, pitch, and roll.
 */
export class HeadRigModule implements RigModule {
  public readonly id = 'head-rig';
  private pivot: THREE.Object3D | null = null;

  public bind(root: THREE.Object3D): void {
    this.pivot = root;
  }

  public apply(pose: FacialHeadPose): void {
    if (!this.pivot) return;
    const yaw = THREE.MathUtils.degToRad(clampRange(pose.head.yaw, -52, 52));
    const pitch = THREE.MathUtils.degToRad(clampRange(pose.head.pitch, -38, 38));
    const roll = THREE.MathUtils.degToRad(clampRange(pose.head.roll, -36, 36));
    this.pivot.rotation.set(-pitch, yaw, -roll, 'YXZ');
  }
}

/**
 * Coordinates all registered RigModules (extensible to full-body rigs).
 */
export class RigController {
  private modules: RigModule[] = [];
  private root: THREE.Object3D | null = null;

  constructor() {
    this.registerModule(new FaceMorphModule());
    this.registerModule(new EyeGazeModule());
    this.registerModule(new HeadRigModule());
  }

  public registerModule(module: RigModule): void {
    this.modules.push(module);
    if (this.root) {
      module.bind(this.root);
    }
  }

  public bind(root: THREE.Object3D): void {
    this.root = root;
    for (const mod of this.modules) {
      mod.bind(root);
    }
  }

  public apply(pose: FacialHeadPose): void {
    for (const mod of this.modules) {
      mod.apply(pose);
    }
  }
}
