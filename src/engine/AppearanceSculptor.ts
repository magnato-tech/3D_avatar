import * as THREE from 'three';
import type { CharacterAppearance } from '../types/character';

/**
 * Real-time GPU 3D facial proportion sculptor.
 *
 * Applies smooth, anatomically localized vertex-shader deformations in normalized
 * headPivot space (preserving facecap.glb's quantized normals and all 52 ARKit morph targets)
 * while synchronizing eyeball and teeth scales so every slider responds instantly at 60fps.
 */
export class AppearanceSculptor {
  private uniforms = {
    uLocalToPivot: { value: new THREE.Matrix4() },
    uPivotToLocal: { value: new THREE.Matrix4() },
    uHeadCenter: { value: new THREE.Vector3() },
    uHeadSize: { value: new THREE.Vector3(0.22, 0.32, 0.24) },
    uEyeL: { value: new THREE.Vector3() },
    uEyeR: { value: new THREE.Vector3() },
    uMouth: { value: new THREE.Vector3() },
    uGender: { value: 0 },
    uAge: { value: 0 },
    uEyeSize: { value: 1 },
    uEyeRoundness: { value: 0 },
    uEyeCornerTilt: { value: 0 },
    uNoseSize: { value: 1 },
    uNoseWidth: { value: 0 },
    uNoseLength: { value: 0 },
    uMouthSize: { value: 1 },
    uMouthWidth: { value: 0 },
    uLipThickness: { value: 1 },
    uPhiltrumDepth: { value: 0 },
    uBrowSize: { value: 1 },
    uEarSize: { value: 1 },
    uEarProtrusion: { value: 0 },
    uEyeBallScale: { value: 1 },
    uTeethShiftY: { value: 0 },
  };

  private eyeLeftNode: THREE.Object3D | null = null;
  private eyeRightNode: THREE.Object3D | null = null;
  private teethNode: THREE.Object3D | null = null;

  private eyeLBaseScale = new THREE.Vector3(1, 1, 1);
  private eyeRBaseScale = new THREE.Vector3(1, 1, 1);
  private teethBaseScale = new THREE.Vector3(1, 1, 1);

  public bind(headPivot: THREE.Object3D, modelRoot: THREE.Object3D): void {
    headPivot.updateMatrixWorld(true);

    let headMesh: THREE.Mesh | null = null;
    let eyeLeftMesh: THREE.Mesh | null = null;
    let eyeRightMesh: THREE.Mesh | null = null;
    let teethMesh: THREE.Mesh | null = null;

    modelRoot.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const parentName = mesh.parent?.name ?? '';
      if (mesh.morphTargetDictionary) {
        headMesh = mesh;
      } else if (parentName === 'eyeLeft') {
        eyeLeftMesh = mesh;
      } else if (parentName === 'eyeRight') {
        eyeRightMesh = mesh;
      } else if (parentName === 'teeth') {
        teethMesh = mesh;
      }
    });

    if (!headMesh) return;
    const hMesh = headMesh as THREE.Mesh;

    this.eyeLeftNode = eyeLeftMesh ? (eyeLeftMesh as THREE.Mesh).parent : null;
    this.eyeRightNode = eyeRightMesh ? (eyeRightMesh as THREE.Mesh).parent : null;
    this.teethNode = teethMesh ? (teethMesh as THREE.Mesh).parent : null;

    if (this.eyeLeftNode) this.eyeLBaseScale.copy(this.eyeLeftNode.scale);
    if (this.eyeRightNode) this.eyeRBaseScale.copy(this.eyeRightNode.scale);
    if (this.teethNode) this.teethBaseScale.copy(this.teethNode.scale);

    // Compute exact normalized landmarks in headPivot space (headPivot is at identity during bind)
    const headBox = new THREE.Box3().setFromObject(hMesh);
    const headCenter = headBox.getCenter(new THREE.Vector3());
    const headSize = headBox.getSize(new THREE.Vector3());

    const eyeL = eyeLeftMesh
      ? new THREE.Box3().setFromObject(eyeLeftMesh).getCenter(new THREE.Vector3())
      : new THREE.Vector3(headCenter.x + headSize.x * 0.19, headCenter.y + headSize.y * 0.06, headBox.max.z - headSize.z * 0.16);
    const eyeR = eyeRightMesh
      ? new THREE.Box3().setFromObject(eyeRightMesh).getCenter(new THREE.Vector3())
      : new THREE.Vector3(headCenter.x - headSize.x * 0.19, headCenter.y + headSize.y * 0.06, headBox.max.z - headSize.z * 0.16);
    const mouth = teethMesh
      ? new THREE.Box3().setFromObject(teethMesh).getCenter(new THREE.Vector3())
      : new THREE.Vector3(headCenter.x, headCenter.y - headSize.y * 0.19, headBox.max.z - headSize.z * 0.14);

    hMesh.updateMatrixWorld(true);
    const localToPivot = hMesh.matrixWorld.clone();
    const pivotToLocal = localToPivot.clone().invert();

    this.uniforms.uLocalToPivot.value.copy(localToPivot);
    this.uniforms.uPivotToLocal.value.copy(pivotToLocal);
    this.uniforms.uHeadCenter.value.copy(headCenter);
    this.uniforms.uHeadSize.value.copy(headSize);
    this.uniforms.uEyeL.value.copy(eyeL);
    this.uniforms.uEyeR.value.copy(eyeR);
    this.uniforms.uMouth.value.copy(mouth);

    const origMat = hMesh.material as THREE.MeshStandardMaterial;
    if (!origMat) return;
    // Clone material so the head proportion shader runs ONLY on headMesh (facecap.glb shares lambert5 with eyeLeft/eyeRight/teeth!)
    const mat = origMat.clone();
    hMesh.material = mat;

    const uniforms = this.uniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uLocalToPivot = uniforms.uLocalToPivot;
      shader.uniforms.uPivotToLocal = uniforms.uPivotToLocal;
      shader.uniforms.uHeadCenter = uniforms.uHeadCenter;
      shader.uniforms.uHeadSize = uniforms.uHeadSize;
      shader.uniforms.uEyeL = uniforms.uEyeL;
      shader.uniforms.uEyeR = uniforms.uEyeR;
      shader.uniforms.uMouth = uniforms.uMouth;
      shader.uniforms.uGender = uniforms.uGender;
      shader.uniforms.uAge = uniforms.uAge;
      shader.uniforms.uEyeSize = uniforms.uEyeSize;
      shader.uniforms.uEyeRoundness = uniforms.uEyeRoundness;
      shader.uniforms.uEyeCornerTilt = uniforms.uEyeCornerTilt;
      shader.uniforms.uEyeBallScale = uniforms.uEyeBallScale;
      shader.uniforms.uNoseSize = uniforms.uNoseSize;
      shader.uniforms.uNoseWidth = uniforms.uNoseWidth;
      shader.uniforms.uNoseLength = uniforms.uNoseLength;
      shader.uniforms.uMouthSize = uniforms.uMouthSize;
      shader.uniforms.uMouthWidth = uniforms.uMouthWidth;
      shader.uniforms.uLipThickness = uniforms.uLipThickness;
      shader.uniforms.uPhiltrumDepth = uniforms.uPhiltrumDepth;
      shader.uniforms.uBrowSize = uniforms.uBrowSize;
      shader.uniforms.uEarSize = uniforms.uEarSize;
      shader.uniforms.uEarProtrusion = uniforms.uEarProtrusion;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform mat4 uLocalToPivot;
          uniform mat4 uPivotToLocal;
          uniform vec3 uHeadCenter;
          uniform vec3 uHeadSize;
          uniform vec3 uEyeL;
          uniform vec3 uEyeR;
          uniform vec3 uMouth;
          uniform float uGender;
          uniform float uAge;
          uniform float uEyeSize;
          uniform float uEyeRoundness;
          uniform float uEyeCornerTilt;
          uniform float uEyeBallScale;
          uniform float uNoseSize;
          uniform float uNoseWidth;
          uniform float uNoseLength;
          uniform float uMouthSize;
          uniform float uMouthWidth;
          uniform float uLipThickness;
          uniform float uPhiltrumDepth;
          uniform float uBrowSize;
          uniform float uEarSize;
          uniform float uEarProtrusion;`
        )
        .replace(
          '#include <morphtarget_vertex>',
          `#include <morphtarget_vertex>
          {
            // Transform morphed vertex into clean normalized headPivot space (+X right, +Y up, +Z front).
            // All regions evaluate against rest-pose p0 and accumulate into disp so shifting the chin/lower face
            // (e.g. Barn) never misaligns the mouth, lip, or philtrum centers!
            vec3 p0 = (uLocalToPivot * vec4(transformed, 1.0)).xyz;
            vec3 disp = vec3(0.0);
            vec3 hs = max(uHeadSize, vec3(0.001));
            float eyeMidY = (uEyeL.y + uEyeR.y) * 0.5;
            float eyeSpan = max(abs(uEyeL.x - uEyeR.x), hs.x * 0.35);
            float frontMask = smoothstep(uHeadCenter.z - hs.z * 0.12, uHeadCenter.z + hs.z * 0.12, p0.z);

            // 1. Feminine (-1) vs Masculine (+1) anatomical traits
            float g = uGender;
            if (abs(g) > 0.001) {
              float jawT = 1.0 - smoothstep(uMouth.y - hs.y * 0.14, eyeMidY - hs.y * 0.14, p0.y);
              // Keep vertical chin lift strictly BELOW the lower lip so the mouth line never bends into ^
              float belowLipT = 1.0 - smoothstep(uMouth.y - hs.y * 0.17, uMouth.y - hs.y * 0.055, p0.y);
              float chinCenterMask = 1.0 - smoothstep(0.0, hs.x * 0.34, abs(p0.x - uHeadCenter.x));
              disp.x += (p0.x - uHeadCenter.x) * (g * jawT * 0.16);
              disp.y -= g * belowLipT * chinCenterMask * 0.008;
              disp.z += g * jawT * frontMask * 0.006;

              float browMask = exp(-pow((p0.y - (eyeMidY + hs.y * 0.125)) / (hs.y * 0.045), 2.0))
                             * (1.0 - smoothstep(hs.x * 0.04, hs.x * 0.44, abs(p0.x - uHeadCenter.x)))
                             * smoothstep(eyeMidY + hs.y * 0.055, eyeMidY + hs.y * 0.095, p0.y)
                             * frontMask;
              disp.z += g * browMask * 0.0085;
              disp.y -= g * browMask * 0.0035;

              float fem = max(0.0, -g);
              float cheekL = exp(-dot((p0.xy - vec2(uEyeL.x * 1.12, eyeMidY - hs.y * 0.11)) / (hs.xy * 0.16), (p0.xy - vec2(uEyeL.x * 1.12, eyeMidY - hs.y * 0.11)) / (hs.xy * 0.16)));
              float cheekR = exp(-dot((p0.xy - vec2(uEyeR.x * 1.12, eyeMidY - hs.y * 0.11)) / (hs.xy * 0.16), (p0.xy - vec2(uEyeR.x * 1.12, eyeMidY - hs.y * 0.11)) / (hs.xy * 0.16)));
              disp.z += fem * (cheekL + cheekR) * frontMask * 0.0065;

              float eyeClear = smoothstep(eyeSpan * 0.20, eyeSpan * 0.30, min(length(p0.xy - uEyeL.xy), length(p0.xy - uEyeR.xy)));
              float noseBridge = exp(-dot((p0.xy - vec2(uHeadCenter.x, eyeMidY - hs.y * 0.12)) / vec2(eyeSpan * 0.18, hs.y * 0.09), (p0.xy - vec2(uHeadCenter.x, eyeMidY - hs.y * 0.12)) / vec2(eyeSpan * 0.18, hs.y * 0.09))) * frontMask * eyeClear;
              disp.x += (p0.x - uHeadCenter.x) * (g * noseBridge * 0.16);
              disp.z += g * noseBridge * 0.005;
            }

            // 1b. Child (-1) vs Adult (+1) craniofacial proportions
            float age = uAge;
            if (abs(age) > 0.001) {
              float child = max(0.0, -age);
              float adult = max(0.0, age);
              float eyeSafe = smoothstep(eyeSpan * 0.22, eyeSpan * 0.34, min(length(p0.xy - uEyeL.xy), length(p0.xy - uEyeR.xy)));
              float mouthSafe = smoothstep(eyeSpan * 0.26, eyeSpan * 0.44, length((p0.xy - uMouth.xy) * vec2(1.0, 1.8)));

              // Cranium / forehead fullness
              float craniumT = smoothstep(eyeMidY + hs.y * 0.05, uHeadCenter.y + hs.y * 0.42, p0.y);
              disp.x += (p0.x - uHeadCenter.x) * (child * craniumT * 0.09 - adult * craniumT * 0.03);
              disp.y += child * craniumT * 0.008;
              disp.z += child * craniumT * frontMask * 0.009;

              // Lower face height & chin: vertical lift strictly BELOW lower lip so lips stay aligned with teeth!
              float lowerT = 1.0 - smoothstep(uMouth.y - hs.y * 0.16, eyeMidY - hs.y * 0.12, p0.y);
              float chinOnlyT = 1.0 - smoothstep(uMouth.y - hs.y * 0.17, uMouth.y - hs.y * 0.055, p0.y);
              disp.y += child * chinOnlyT * 0.012 - adult * chinOnlyT * 0.013;
              disp.x += (p0.x - uHeadCenter.x) * (-child * lowerT * 0.07 + adult * lowerT * 0.04);

              // Cheeks: fuller chubby cheeks for child, clear of mouth corners so mouth stays small
              vec2 cL = vec2(uEyeL.x * 1.18, eyeMidY - hs.y * 0.145);
              vec2 cR = vec2(uEyeR.x * 1.18, eyeMidY - hs.y * 0.145);
              float cheekFull = (
                exp(-dot((p0.xy - cL) / (hs.xy * 0.17), (p0.xy - cL) / (hs.xy * 0.17))) +
                exp(-dot((p0.xy - cR) / (hs.xy * 0.17), (p0.xy - cR) / (hs.xy * 0.17)))
              ) * frontMask * eyeSafe * mouthSafe;
              disp.z += (child * 0.011 - adult * 0.006) * cheekFull;
              disp.x += sign(p0.x - uHeadCenter.x) * (child * 0.005 - adult * 0.003) * cheekFull * smoothstep(0.0, hs.x * 0.18, abs(p0.x - uHeadCenter.x));

              // Nose: shorter/smaller button nose for child (strictly above mouth so upper lip never lifts into ^)
              float aboveMouth = smoothstep(uMouth.y + hs.y * 0.05, uMouth.y + hs.y * 0.11, p0.y);
              vec2 nPos = vec2(uHeadCenter.x, eyeMidY - hs.y * 0.13);
              float nMask = exp(-dot((p0.xy - nPos) / vec2(eyeSpan * 0.24, hs.y * 0.10), (p0.xy - nPos) / vec2(eyeSpan * 0.24, hs.y * 0.10))) * frontMask * eyeSafe * aboveMouth;
              disp.z += (-child * 0.0085 + adult * 0.007) * nMask;
              disp.y += (child * 0.005 - adult * 0.004) * nMask;
            }

            // 2. Eye size, shape (narrow <-> round), and outer corner tilt (down <-> up)
            float eDelta = (uEyeSize - 1.0) + max(0.0, -uGender) * 0.08 + max(0.0, -uAge) * 0.10;
            float eRound = uEyeRoundness;
            float eTilt = uEyeCornerTilt;
            float ballGrow = max(0.0, uEyeBallScale - 1.0);
            if (abs(eDelta) > 0.001 || abs(eRound) > 0.001 || abs(eTilt) > 0.001 || ballGrow > 0.001) {
              // Strictly < 0.44 * eyeSpan so left & right eye envelopes never collide across the nose bridge
              float orbitR = eyeSpan * (eDelta > 0.0 || ballGrow > 0.0 ? 0.42 : 0.36);

              vec2 dL = p0.xy - uEyeL.xy;
              float rL = length(dL) / orbitR;
              if (rL < 1.0) {
                float tL = 1.0 - rL * rL;
                float wL2 = tL * tL * frontMask;
                disp.xy += dL * eDelta * wL2 * 0.56;
                disp.y += dL.y * eRound * wL2 * 0.48;
                disp.x += dL.x * max(0.0, -eRound) * wL2 * 0.14;
                float outerL = smoothstep(-orbitR * 0.05, orbitR * 0.55, dL.x);
                disp.y += eTilt * outerL * wL2 * 0.0135;
                disp.x += max(0.0, eTilt) * outerL * wL2 * 0.004;
                float zWrapL = max(0.0, -eDelta) * 0.044 + max(0.0, eDelta) * 0.006 + max(0.0, -eRound) * 0.014 + ballGrow * 0.016;
                disp.z += zWrapL * wL2;
              }

              vec2 dR = p0.xy - uEyeR.xy;
              float rR = length(dR) / orbitR;
              if (rR < 1.0) {
                float tR = 1.0 - rR * rR;
                float wR2 = tR * tR * frontMask;
                disp.xy += dR * eDelta * wR2 * 0.56;
                disp.y += dR.y * eRound * wR2 * 0.48;
                disp.x += dR.x * max(0.0, -eRound) * wR2 * 0.14;
                float outerR = smoothstep(-orbitR * 0.05, orbitR * 0.55, -dR.x);
                disp.y += eTilt * outerR * wR2 * 0.0135;
                disp.x -= max(0.0, eTilt) * outerR * wR2 * 0.004;
                float zWrapR = max(0.0, -eDelta) * 0.044 + max(0.0, eDelta) * 0.006 + max(0.0, -eRound) * 0.014 + ballGrow * 0.016;
                disp.z += zWrapR * wR2;
              }
            }

            // 3. Nose size, width (narrow <-> wide), and bridge length (short <-> long)
            float nDelta = uNoseSize - 1.0;
            float nWidth = uNoseWidth;
            float nLen = uNoseLength;
            if (abs(nDelta) > 0.001 || abs(nWidth) > 0.001 || abs(nLen) > 0.001) {
              float noseEyeClear = smoothstep(eyeSpan * 0.18, eyeSpan * 0.28, min(length(p0.xy - uEyeL.xy), length(p0.xy - uEyeR.xy)));
              vec3 noseCenter = vec3(uHeadCenter.x, eyeMidY - hs.y * 0.125, uHeadCenter.z + hs.z * 0.36);
              vec2 dN = (p0.xy - noseCenter.xy) / vec2(eyeSpan * 0.30, hs.y * 0.145);
              float rN = length(dN);
              if (rN < 1.0) {
                float wN = (1.0 - rN * rN) * (1.0 - rN * rN) * frontMask * noseEyeClear;
                disp.x += (p0.x - noseCenter.x) * (nDelta * wN * 0.58);
                disp.y += (p0.y - noseCenter.y) * (nDelta * wN * 0.42);
                disp.z += nDelta * wN * hs.z * 0.11;

                float wingBias = 0.65 + 0.35 * (1.0 - smoothstep(noseCenter.y - hs.y * 0.05, noseCenter.y + hs.y * 0.08, p0.y));
                disp.x += (p0.x - noseCenter.x) * (nWidth * wN * wingBias * 0.42);
              }

              if (abs(nLen) > 0.001) {
                // Lengthens/shortens the nose bridge AND shifts the entire lower face (mouth + chin) uniformly
                // so eye-to-mouth distance changes naturally without distorting the lips or exposing teeth!
                float midFaceT = 1.0 - smoothstep(uMouth.y + hs.y * 0.045, eyeMidY - hs.y * 0.045, p0.y);
                disp.y -= nLen * midFaceT * 0.014;

                float noseAboveMouth = smoothstep(uMouth.y + hs.y * 0.05, uMouth.y + hs.y * 0.11, p0.y);
                float bridgeX = exp(-pow((p0.x - uHeadCenter.x) / (eyeSpan * 0.24), 2.0));
                float bridgeZone = exp(-pow((p0.y - (eyeMidY - hs.y * 0.095)) / (hs.y * 0.10), 2.0));
                float wBridge = bridgeX * bridgeZone * frontMask * noseEyeClear * noseAboveMouth;
                disp.z += nLen * wBridge * 0.0085;
              }
            }

            // 4. Mouth size, horizontal mouth length/width, lip thickness, and philtrum + Cupid's bow
            // Child automatically adds a natural small-mouth proportion (-0.20) so child mouths never look oversized!
            float mDelta = (uMouthSize - 1.0) - max(0.0, -uAge) * 0.20;
            float mWidth = uMouthWidth;
            float lipDelta = uLipThickness - 1.0;
            float phil = uPhiltrumDepth;
            if (abs(mDelta) > 0.001 || abs(mWidth) > 0.001 || abs(lipDelta) > 0.001 || abs(phil) > 0.001) {
              vec2 dM = (p0.xy - uMouth.xy) / vec2(eyeSpan * 0.68, hs.y * 0.13);
              float rM = length(dM);
              if (rM < 1.0) {
                float wM = (1.0 - rM * rM) * (1.0 - rM * rM) * frontMask;
                float mouthScaleX = clamp(mDelta * 0.68, -0.58, 0.72);
                float mouthScaleY = clamp(mDelta * 0.58, -0.52, 0.65);
                disp.x += (p0.x - uMouth.x) * (mouthScaleX * wM);
                disp.y += (p0.y - uMouth.y) * (mouthScaleY * wM);
                // Keep small lips gently cushioned in front of teeth so teeth never poke through
                disp.z += max(0.0, mDelta) * wM * hs.z * 0.025 + max(0.0, -mDelta) * wM * 0.007;

                if (abs(lipDelta) > 0.001) {
                  // Separate upper & lower lip pillows for lush, realistic fullness (up to 240%) while keeping seam sealed
                  float lipXMask = exp(-pow((p0.x - uMouth.x) / (eyeSpan * 0.36), 2.0)) * frontMask;
                  float dyLip = p0.y - uMouth.y;
                  float upperLipBody = exp(-pow((dyLip - hs.y * 0.022) / (hs.y * 0.026), 2.0)) * smoothstep(0.0, hs.y * 0.012, dyLip);
                  float lowerLipBody = exp(-pow((dyLip + hs.y * 0.025) / (hs.y * 0.029), 2.0)) * smoothstep(0.0, hs.y * 0.012, -dyLip);
                  float lipCore = (upperLipBody + lowerLipBody * 1.12) * lipXMask;

                  // Roll upper lip upward and lower lip generously downward + lush forward pillow projection
                  disp.y += (upperLipBody * 0.0105 - lowerLipBody * 0.0135) * lipXMask * lipDelta;
                  disp.z += lipCore * lipDelta * 0.0125;
                }
              }

              // Dedicated horizontal mouth length/width so the mouth corners move unmistakably without flaring the outer jaw
              if (abs(mWidth) > 0.001) {
                vec2 dW = (p0.xy - uMouth.xy) / vec2(eyeSpan * 0.80, hs.y * 0.115);
                float rW = length(dW);
                if (rW < 1.0) {
                  float jawEdgeGuard = 1.0 - smoothstep(hs.x * 0.28, hs.x * 0.42, abs(p0.x - uHeadCenter.x));
                  float wW = (1.0 - rW * rW) * frontMask * jawEdgeGuard;
                  disp.x += (p0.x - uMouth.x) * clamp(mWidth * 0.56, -0.52, 0.68) * wW;
                  disp.z -= max(0.0, mWidth) * wW * pow(abs(p0.x - uMouth.x) / (eyeSpan * 0.52), 2.0) * 0.008;
                  disp.z += max(0.0, -mWidth) * wW * 0.005;
                }
              }

              if (abs(phil) > 0.001) {
                float dx = p0.x - uMouth.x;
                float adx = abs(dx);
                float upperLipY = uMouth.y + hs.y * 0.028;
                float philMidY = uMouth.y + hs.y * 0.056;

                float grooveX = exp(-pow(adx / (eyeSpan * 0.055), 2.0));
                float grooveY = exp(-pow((p0.y - philMidY) / (hs.y * 0.038), 2.0));
                float grooveMask = grooveX * grooveY * frontMask;
                disp.z -= phil * grooveMask * 0.0068;

                float dipY = exp(-pow((p0.y - upperLipY) / (hs.y * 0.022), 2.0));
                disp.y -= phil * grooveX * dipY * frontMask * 0.0038;

                float peakDist = eyeSpan * 0.115;
                float peakX = exp(-pow((adx - peakDist) / (eyeSpan * 0.058), 2.0));
                float ridgeMask = peakX * grooveY * frontMask;
                float bowPeakMask = peakX * dipY * frontMask;
                disp.z += phil * ridgeMask * 0.0055;
                disp.y += phil * bowPeakMask * 0.0052;
                disp.z += phil * bowPeakMask * 0.0042;
              }
            }

            // 5. Eyebrow size / prominence
            float bDelta = uBrowSize - 1.0;
            if (abs(bDelta) > 0.001) {
              float browEyeClear = smoothstep(eyeSpan * 0.19, eyeSpan * 0.29, min(length(p0.xy - uEyeL.xy), length(p0.xy - uEyeR.xy)));
              float browYCenter = eyeMidY + hs.y * 0.115;
              vec2 browPosL = vec2(uEyeL.x * 1.02, browYCenter);
              vec2 browPosR = vec2(uEyeR.x * 1.02, browYCenter);
              float rBL = length((p0.xy - browPosL) / vec2(eyeSpan * 0.42, hs.y * 0.08));
              float rBR = length((p0.xy - browPosR) / vec2(eyeSpan * 0.42, hs.y * 0.08));
              float wBL = rBL < 1.0 ? (1.0 - rBL * rBL) * (1.0 - rBL * rBL) * frontMask * browEyeClear : 0.0;
              float wBR = rBR < 1.0 ? (1.0 - rBR * rBR) * (1.0 - rBR * rBR) * frontMask * browEyeClear : 0.0;
              float wB = max(wBL, wBR);
              if (wB > 0.0) {
                disp.y += (p0.y - browYCenter) * bDelta * wB * 0.95 + bDelta * wB * 0.0075;
                disp.z += bDelta * wB * hs.z * 0.095;
              }
            }

            // 6. Ear size & protrusion
            float earS = uEarSize - 1.0;
            float earP = uEarProtrusion;
            if (abs(earS) > 0.001 || abs(earP) > 0.001) {
              float adxEar = abs(p0.x - uHeadCenter.x);
              float sideSign = p0.x >= uHeadCenter.x ? 1.0 : -1.0;
              float earCenterY = eyeMidY - hs.y * 0.085;
              float earCenterZ = uHeadCenter.z - hs.z * 0.08;
              float earInnerX = hs.x * 0.37;

              float earLatMask = smoothstep(earInnerX, hs.x * 0.47, adxEar);
              float earYMask = exp(-pow((p0.y - earCenterY) / (hs.y * 0.175), 2.0));
              float earZMask = exp(-pow((p0.z - earCenterZ) / (hs.z * 0.24), 2.0));
              float earMask = earLatMask * earYMask * earZMask;

              if (earMask > 0.001) {
                vec3 earPivot = vec3(uHeadCenter.x + sideSign * hs.x * 0.40, earCenterY, earCenterZ + hs.z * 0.04);
                disp += (p0 - earPivot) * (earS * earMask * 0.62);

                float outerRim = smoothstep(earInnerX, hs.x * 0.52, adxEar);
                disp.x += sideSign * earP * earMask * (0.007 + 0.014 * outerRim);
                disp.z += earP * earMask * outerRim * 0.011;
              }
            }

            vec3 p = p0 + disp;
            transformed = (uPivotToLocal * vec4(p, 1.0)).xyz;
          }`
        );
    };

    mat.customProgramCacheKey = () => 'nova-appearance-sculptor-v15';
    mat.needsUpdate = true;

    // Attach centered GPU scaling to each eyeball around its OWN local bounding-box center
    if (eyeLeftMesh) this.bindCenteredEyeScale(eyeLeftMesh, 'left');
    if (eyeRightMesh) this.bindCenteredEyeScale(eyeRightMesh, 'right');
    // Keep teeth locked vertically to the mouth when noseLength adjusts eye-to-mouth distance
    if (teethMesh) this.bindTeethShift(teethMesh);
  }

  private bindTeethShift(teethMesh: THREE.Mesh): void {
    const orig = teethMesh.material as THREE.MeshStandardMaterial;
    if (!orig) return;
    teethMesh.updateMatrixWorld(true);
    const localToPivot = teethMesh.matrixWorld.clone();
    const pivotToLocal = localToPivot.clone().invert();

    const teethMat = orig.clone();
    teethMesh.material = teethMat;

    const uShiftY = this.uniforms.uTeethShiftY;
    teethMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTeethLocalToPivot = { value: localToPivot };
      shader.uniforms.uTeethPivotToLocal = { value: pivotToLocal };
      shader.uniforms.uTeethShiftY = uShiftY;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform mat4 uTeethLocalToPivot;
          uniform mat4 uTeethPivotToLocal;
          uniform float uTeethShiftY;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          {
            vec3 tp = (uTeethLocalToPivot * vec4(transformed, 1.0)).xyz;
            tp.y += uTeethShiftY;
            transformed = (uTeethPivotToLocal * vec4(tp, 1.0)).xyz;
          }`
        );
    };
    teethMat.customProgramCacheKey = () => 'nova-teeth-shift-v1';
    teethMat.needsUpdate = true;
  }

  private bindCenteredEyeScale(eyeMesh: THREE.Mesh, side: 'left' | 'right'): void {
    const orig = eyeMesh.material as THREE.MeshStandardMaterial;
    if (!orig) return;
    eyeMesh.geometry.computeBoundingBox();
    const localCenter = eyeMesh.geometry.boundingBox
      ? eyeMesh.geometry.boundingBox.getCenter(new THREE.Vector3())
      : new THREE.Vector3();

    const eyeMat = orig.clone();
    eyeMesh.material = eyeMat;

    const uScale = this.uniforms.uEyeBallScale;
    eyeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uEyeCenter = { value: localCenter };
      shader.uniforms.uEyeBallScale = uScale;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uEyeCenter;
          uniform float uEyeBallScale;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed = uEyeCenter + (transformed - uEyeCenter) * uEyeBallScale;`
        );
    };
    eyeMat.customProgramCacheKey = () => `nova-eye-scale-${side}-v1`;
    eyeMat.needsUpdate = true;
  }

  public apply(appearance: CharacterAppearance): void {
    this.uniforms.uGender.value = appearance.genderTraits;
    this.uniforms.uAge.value = appearance.ageTraits;
    this.uniforms.uEyeSize.value = appearance.eyeSize;
    this.uniforms.uEyeRoundness.value = appearance.eyeRoundness;
    this.uniforms.uEyeCornerTilt.value = appearance.eyeCornerTilt;
    this.uniforms.uNoseSize.value = appearance.noseSize;
    this.uniforms.uNoseWidth.value = appearance.noseWidth;
    this.uniforms.uNoseLength.value = appearance.noseLength;
    this.uniforms.uTeethShiftY.value = -appearance.noseLength * 0.014;
    this.uniforms.uMouthSize.value = appearance.mouthSize;
    this.uniforms.uMouthWidth.value = appearance.mouthWidth;
    this.uniforms.uLipThickness.value = appearance.lipThickness;
    this.uniforms.uPhiltrumDepth.value = appearance.philtrumDepth;
    this.uniforms.uBrowSize.value = appearance.browSize;
    this.uniforms.uEarSize.value = appearance.earSize;
    this.uniforms.uEarProtrusion.value = appearance.earProtrusion;

    // Independent eyeball size (no double-boosting from eyeSize so eyeballs stay neatly inside sockets!)
    this.uniforms.uEyeBallScale.value = Math.min(1.42, Math.max(0.72, appearance.eyeballSize));

    if (this.eyeLeftNode) this.eyeLeftNode.scale.copy(this.eyeLBaseScale);
    if (this.eyeRightNode) this.eyeRightNode.scale.copy(this.eyeRBaseScale);
    if (this.teethNode) this.teethNode.scale.copy(this.teethBaseScale);
  }
}
