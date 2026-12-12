import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MOOD_CONFIGS } from '../data/defaults';
import {
  GestureTelemetry,
  IMPERIAL_SCROLL_ID,
  MoodPreset,
  MorphMode,
  WishCard,
} from '../types';
import {
  createDaiqingInkSkyTexture,
  createGroundMistTexture,
  createImperialScrollTexture,
  createPineNeedleTuftTexture,
  createSnowflakeTexture,
  createSoftParticleTexture,
  createWishSlipTexture,
} from '../utils/textures';

export interface ChristmasTreeSceneHandle {
  captureSnapshot: () => string | null;
  resetCamera: () => void;
  pickNearestWishId: () => string;
}

interface ChristmasTreeSceneProps {
  morphMode: MorphMode;
  mood: MoodPreset;
  snowEnabled: boolean;
  autoRotate: boolean;
  reducedMotion: boolean;
  wishes: WishCard[];
  activeWishId: string | null;
  gestureRef: React.MutableRefObject<GestureTelemetry>;
  onSelectWish: (id: string) => void;
  onWebglError?: () => void;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

interface MorphItemData {
  treePos: THREE.Vector3;
  nebulaPos: THREE.Vector3;
  baseScale: number;
  phase: number;
  rotY: number;
}

interface HangingSlipNode {
  id: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
  treePos: THREE.Vector3;
  nebulaPos: THREE.Vector3;
  treeRotY: number;
  phase: number;
}

interface BranchSpec {
  start: THREE.Vector3;
  mid: THREE.Vector3;
  end: THREE.Vector3;
  tier: number;
  angle: number;
}

const READABLE_TEXT_LAYER = 2;

// Draw paper textures after bloom so snow and light flares never wash out the writing.
// The composer's depth buffer is preserved, keeping slips correctly occluded by branches.
class ReadableTextPass extends Pass {
  constructor(private readonly scene: THREE.Scene, private readonly camera: THREE.Camera) {
    super();
    this.needsSwap = false;
  }

  render(
    renderer: THREE.WebGLRenderer,
    _writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ) {
    const previousMask = this.camera.layers.mask;
    const previousAutoClear = renderer.autoClear;
    const previousBackground = this.scene.background;
    this.camera.layers.set(READABLE_TEXT_LAYER);
    this.scene.background = null;
    renderer.autoClear = false;
    renderer.setRenderTarget(readBuffer);
    renderer.render(this.scene, this.camera);
    this.scene.background = previousBackground;
    this.camera.layers.mask = previousMask;
    renderer.autoClear = previousAutoClear;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Refined Golden Osmanthus Spray (金桂花枝) — existing count preserved!
 */
function createGoldenOsmanthusSpray(
  goldMat: THREE.MeshStandardMaterial,
  brightGoldMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 0.14, 0.04),
    new THREE.Vector3(0.52, 0.34, 0.02),
    new THREE.Vector3(0.74, 0.54, -0.02),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.0085, 5, false), goldMat);
  group.add(stem);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.036, 0.055, 0, 0.145);
  leafShape.quadraticCurveTo(-0.036, 0.055, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 5);
  const budGeo = new THREE.OctahedronGeometry(0.022, 0);

  const steps = [0.22, 0.42, 0.62, 0.8, 0.96];
  steps.forEach((t, idx) => {
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const baseAngle = Math.atan2(tangent.y, tangent.x);
    const scaleFactor = 1.05 - idx * 0.11;

    [-1, 1].forEach((side) => {
      const leaf = new THREE.Mesh(leafGeo, goldMat);
      leaf.position.copy(pt);
      leaf.rotation.z = baseAngle - Math.PI / 2 + side * 0.68;
      leaf.rotation.y = side * 0.35;
      leaf.scale.setScalar(scaleFactor);
      group.add(leaf);
    });

    if (idx >= 1 && idx <= 3) {
      const bud = new THREE.Mesh(budGeo, brightGoldMat);
      bud.position.copy(pt).add(new THREE.Vector3(0, 0.028, 0.018));
      group.add(bud);
    }
  });

  const tip = curve.getPoint(1);
  const tipLeaf = new THREE.Mesh(leafGeo, goldMat);
  tipLeaf.position.copy(tip);
  tipLeaf.rotation.z = -0.78;
  tipLeaf.scale.setScalar(0.75);
  group.add(tipLeaf);

  return group;
}

/**
 * Traditional Oriental Red Lantern (小红灯笼) with gentle warm inner candlelight glow.
 */
function createRedLantern(
  lanternSilkMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  cinnabarMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();

  // Fine hanging gold thread
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.28, 5), goldMat);
  wire.position.y = 0.24;
  group.add(wire);

  // Classic gently oblate ribbed red silk lantern body
  const bodyGeo = new THREE.SphereGeometry(0.145, 18, 14);
  bodyGeo.scale(1.0, 0.84, 1.0);
  const body = new THREE.Mesh(bodyGeo, lanternSilkMat);
  group.add(body);

  // Subtle vertical gold/dark ribs for authentic paper-lantern contour
  const ribGeo = new THREE.TorusGeometry(0.144, 0.0045, 5, 22);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(ribGeo, goldMat);
    rib.scale.set(1.0, 0.84, 1.0);
    rib.rotation.y = (i * Math.PI) / 4;
    group.add(rib);
  }

  // Top & bottom gold collar caps
  const capGeo = new THREE.CylinderGeometry(0.052, 0.062, 0.032, 12);
  const topCap = new THREE.Mesh(capGeo, goldMat);
  topCap.position.y = 0.125;
  const botCap = new THREE.Mesh(capGeo, goldMat);
  botCap.position.y = -0.125;
  group.add(topCap, botCap);

  // Delicate bottom red-gold tassel
  const tasselCord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11, 5), goldMat);
  tasselCord.position.y = -0.18;
  const tasselBody = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 8), cinnabarMat);
  tasselBody.position.y = -0.27;
  group.add(tasselCord, tasselBody);

  return group;
}

/**
 * Delicate Open Golden Laurel Wreath Charm (金色桂冠小挂饰) —
 * matching the iconic circular golden wreaths nestled in the pine boughs of the reference image!
 */
function createGoldenLaurelWreath(goldMat: THREE.MeshStandardMaterial): THREE.Group {
  const group = new THREE.Group();

  // Thin top hanging wire
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.22, 5), goldMat);
  wire.position.y = 0.28;
  group.add(wire);

  // Open circular gold stem ring (open slightly at top just like a classical laurel crown!)
  const ringRadius = 0.19;
  const arcGeo = new THREE.TorusGeometry(ringRadius, 0.0085, 6, 30, Math.PI * 1.78);
  const arc = new THREE.Mesh(arcGeo, goldMat);
  arc.rotation.z = -Math.PI * 0.39;
  group.add(arc);

  // Pointed small golden laurel leaves paired along both left & right wreath arcs
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.026, 0.042, 0, 0.098);
  leafShape.quadraticCurveTo(-0.026, 0.042, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 4);

  const pairsPerSide = 7;
  for (let side of [-1, 1]) {
    for (let i = 0; i < pairsPerSide; i++) {
      const frac = 0.14 + (i / (pairsPerSide - 1)) * 0.74;
      const angle = -Math.PI / 2 + side * frac * Math.PI;
      const x = Math.cos(angle) * ringRadius;
      const y = Math.sin(angle) * ringRadius;
      const tangentAngle = angle + (side === 1 ? Math.PI / 2 : -Math.PI / 2);

      // Outer & inner angled gold leaves
      [-0.52, 0.48].forEach((offset) => {
        const leaf = new THREE.Mesh(leafGeo, goldMat);
        leaf.position.set(x, y, 0);
        leaf.rotation.z = tangentAngle - Math.PI / 2 + offset * side;
        leaf.rotation.y = offset * 0.3;
        leaf.scale.setScalar(0.86 + (1 - Math.abs(frac - 0.5)) * 0.22);
        group.add(leaf);
      });
    }
  }

  return group;
}

/**
 * Refined Gold-Rimmed Scholar Hat Charm (状元帽).
 */
function createScholarHatCharm(
  goldMat: THREE.MeshStandardMaterial,
  darkJadeMat: THREE.MeshStandardMaterial,
  cinnabarMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const group = new THREE.Group();

  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.32, 5), goldMat);
  thread.position.y = 0.28;
  group.add(thread);

  const crownMain = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.145, 0.13, 16), darkJadeMat);
  crownMain.position.y = 0.04;
  group.add(crownMain);

  const crownTop = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.095, 0.085, 16), darkJadeMat);
  crownTop.position.y = 0.125;
  group.add(crownTop);

  const lowerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.011, 8, 24), goldMat);
  lowerGoldRing.rotation.x = Math.PI / 2;
  lowerGoldRing.position.y = -0.025;
  group.add(lowerGoldRing);

  const midGoldRing = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.008, 8, 20), goldMat);
  midGoldRing.rotation.x = Math.PI / 2;
  midGoldRing.position.y = 0.095;
  group.add(midGoldRing);

  const redBand = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.15, 0.028, 16), cinnabarMat);
  redBand.position.y = -0.005;
  group.add(redBand);

  const wingRod = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.018, 0.024), goldMat);
  wingRod.position.set(0, 0.025, 0);
  group.add(wingRod);

  [-0.38, 0.38].forEach((wx) => {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.042, 0.016), goldMat);
    tip.position.set(wx, 0.025, 0);
    group.add(tip);

    const tasselCord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 5), goldMat);
    tasselCord.position.set(wx * 0.72, -0.07, 0);
    group.add(tasselCord);

    const tasselDrop = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.095, 8), goldMat);
    tasselDrop.position.set(wx * 0.72, -0.19, 0);
    group.add(tasselDrop);
  });

  return group;
}

export const ChristmasTreeScene = forwardRef<ChristmasTreeSceneHandle, ChristmasTreeSceneProps>(
  function ChristmasTreeScene(
    {
      morphMode,
      mood,
      snowEnabled,
      autoRotate,
      reducedMotion,
      wishes,
      activeWishId,
      gestureRef,
      onSelectWish,
      onWebglError,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);

    const morphModeRef = useRef<MorphMode>(morphMode);
    const moodRef = useRef<MoodPreset>(mood);
    const snowEnabledRef = useRef<boolean>(snowEnabled);
    const autoRotateRef = useRef<boolean>(autoRotate);
    const reducedMotionRef = useRef<boolean>(reducedMotion);
    const activeWishIdRef = useRef<string | null>(activeWishId);
    const onSelectWishRef = useRef(onSelectWish);
    const wishesRef = useRef<WishCard[]>(wishes);

    morphModeRef.current = morphMode;
    moodRef.current = mood;
    snowEnabledRef.current = snowEnabled;
    autoRotateRef.current = autoRotate;
    reducedMotionRef.current = reducedMotion;
    activeWishIdRef.current = activeWishId;
    onSelectWishRef.current = onSelectWish;
    wishesRef.current = wishes;

    const engineRef = useRef<{
      captureSnapshot: () => string | null;
      resetCamera: () => void;
      pickNearestWishId: () => string;
      syncWishes: (nextWishes: WishCard[]) => void;
      refreshFontsTextures: () => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => engineRef.current?.captureSnapshot() ?? null,
      resetCamera: () => engineRef.current?.resetCamera(),
      pickNearestWishId: () => engineRef.current?.pickNearestWishId() ?? IMPERIAL_SCROLL_ID,
    }));

    useEffect(() => {
      engineRef.current?.syncWishes(wishes);
    }, [wishes]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
        });
      } catch {
        onWebglError?.();
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      const isCompactViewport = Math.min(width, height) < 600;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isCompactViewport ? 1.5 : 2),
      );
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

      const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

      // Scene & Daiqing Ink-Wash Exponential Fog (#12211F -> #0A1512)
      const scene = new THREE.Scene();
      const initialMood = MOOD_CONFIGS[moodRef.current];
      scene.background = new THREE.Color(0x0f1e1b);
      const fog = new THREE.FogExp2(0x0f1e1b, 0.024);
      scene.fog = fog;

      // Studio Environment Reflections (RoomEnvironment)
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.62;
      pmremGenerator.dispose();

      // Camera & OrbitControls
      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);
      const homeDistanceForAspect = (aspect: number) => (aspect < 0.65 ? 17.2 : aspect < 0.95 ? 14.2 : 11.4);
      const defaultCamPos = new THREE.Vector3(0, 4.15, homeDistanceForAspect(width / height));
      const defaultTarget = new THREE.Vector3(0, 3.65, 0);
      camera.position.copy(defaultCamPos);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(defaultTarget);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.055;
      controls.enablePan = false;
      controls.minDistance = 4.4;
      controls.maxDistance = 22;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.update();

      // Strict Restrained Bloom (threshold 0.85, strength 0.55, radius 0.35)
      let composer: EffectComposer | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      if (!isSoftwareGl) {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.55, 0.35, 0.85);
        composer.addPass(bloomPass);
        composer.addPass(new ReadableTextPass(scene, camera));
        composer.addPass(new ShaderPass(CopyShader));
      }

      // 1. Rich Daiqing Ink-Wash Sky Dome (#12211F -> #0A1512 with watercolor clouds)
      const inkSkyTex = createDaiqingInkSkyTexture(initialMood.bgTop, initialMood.bgBottom);
      const skyMat = new THREE.MeshBasicMaterial({
        map: inkSkyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(72, 32, 24), skyMat);
      scene.add(skyDome);

      // 2. Dark Daiqing Matte Non-Reflective Ground + Low-Lying Drifting Ink Mist
      const groundMat = new THREE.MeshStandardMaterial({
        color: 0x0a1512,
        roughness: 1.0,
        metalness: 0.0,
        envMapIntensity: 0.0,
      });
      const groundMesh = new THREE.Mesh(new THREE.CircleGeometry(52, 48), groundMat);
      groundMesh.rotation.x = -Math.PI / 2;
      groundMesh.position.y = -0.02;
      groundMesh.receiveShadow = !isSoftwareGl;
      scene.add(groundMesh);

      // Layered drifting low ink-mist wisps around base of tree (soft Daiqing watercolor fog, zero grey disc!)
      const mistTex = createGroundMistTexture();
      const mistPlanes: { mesh: THREE.Mesh; baseX: number; speed: number; phase: number }[] = [];
      const mistSpecs = [
        { x: -2.4, y: 0.72, z: -2.4, w: 9.2, h: 3.4, op: 0.34, spd: 0.14 },
        { x: 2.6, y: 0.85, z: -3.2, w: 10.5, h: 3.8, op: 0.3, spd: -0.11 },
        { x: 0.2, y: 0.52, z: -1.4, w: 8.6, h: 2.8, op: 0.26, spd: 0.09 },
        { x: -3.2, y: 0.48, z: 1.6, w: 7.4, h: 2.2, op: 0.22, spd: 0.16 },
        { x: 3.1, y: 0.56, z: 1.8, w: 7.8, h: 2.4, op: 0.2, spd: -0.13 },
      ];
      mistSpecs.forEach((ms, idx) => {
        const mMat = new THREE.MeshBasicMaterial({
          map: mistTex,
          transparent: true,
          opacity: ms.op,
          depthWrite: false,
          toneMapped: false,
          side: THREE.DoubleSide,
        });
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(ms.w, ms.h), mMat);
        plane.position.set(ms.x, ms.y, ms.z);
        scene.add(plane);
        mistPlanes.push({ mesh: plane, baseX: ms.x, speed: ms.spd, phase: idx * 1.4 });
      });

      // 3. Three-Layer Lighting Rig
      const hemiLight = new THREE.HemisphereLight(0x88aca8, 0x08110e, 0.25);
      scene.add(hemiLight);

      const moonKeyLight = new THREE.DirectionalLight(0xcfe3e2, 1.55);
      moonKeyLight.position.set(-8.5, 13.0, 7.2);
      if (!isSoftwareGl) {
        moonKeyLight.castShadow = true;
        moonKeyLight.shadow.mapSize.set(1024, 1024);
        moonKeyLight.shadow.camera.near = 2;
        moonKeyLight.shadow.camera.far = 30;
        moonKeyLight.shadow.camera.left = -6;
        moonKeyLight.shadow.camera.right = 6;
        moonKeyLight.shadow.camera.top = 10;
        moonKeyLight.shadow.camera.bottom = -2;
        moonKeyLight.shadow.bias = -0.0005;
        moonKeyLight.shadow.normalBias = 0.02;
      }
      scene.add(moonKeyLight);

      const moonRimLight = new THREE.DirectionalLight(0x9ec6c3, 0.6);
      moonRimLight.position.set(6.5, 8.5, -8.5);
      scene.add(moonRimLight);

      const goldPointScroll = new THREE.PointLight(0xf2d398, 2.2, 6.2, 2.0);
      goldPointScroll.position.set(1.5, 4.4, 3.2);
      scene.add(goldPointScroll);

      const goldPointOrnaments = new THREE.PointLight(0xf0ce8e, 1.85, 6.5, 2.0);
      goldPointOrnaments.position.set(-2.0, 2.9, 2.4);
      scene.add(goldPointOrnaments);

      // =========================================================================
      // MAIN TREE ROOT GROUP
      // =========================================================================
      const treeRoot = new THREE.Group();
      scene.add(treeRoot);
      const rng = createRng(20261225);

      // =========================================================================
      // A. SLENDER DEEP-DAIQING PINE SKELETON (40% THINNER, COLOR #1E3D34!)
      // =========================================================================
      const skeletonGroup = new THREE.Group();
      const barkMat = new THREE.MeshStandardMaterial({
        color: 0x1e3d34, // Deep Daiqing pine green — NEVER pure black!
        roughness: 0.88,
        metalness: 0.08,
        transparent: true,
        opacity: 1,
      });

      // Trunk 40% thinner: 0.13 * 0.6 = 0.078
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.05, 1.8, 0.02),
        new THREE.Vector3(-0.04, 3.9, -0.03),
        new THREE.Vector3(0.02, 5.8, 0.01),
        new THREE.Vector3(0, 7.05, 0),
      ]);
      const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 28, 0.078, 9, false), barkMat);
      skeletonGroup.add(trunkMesh);

      // Delicate slender roots 40% thinner: 0.052 * 0.6 = 0.031
      for (let rIdx = 0; rIdx < 5; rIdx++) {
        const ra = (rIdx / 5) * Math.PI * 2 + 0.3;
        const rootCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0.42, 0),
          new THREE.Vector3(Math.cos(ra) * 0.34, 0.13, Math.sin(ra) * 0.34),
          new THREE.Vector3(Math.cos(ra) * 0.72, -0.01, Math.sin(ra) * 0.72),
        ]);
        skeletonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 8, 0.031, 6, false), barkMat));
      }

      const branches: BranchSpec[] = [];
      const tierDefinitions = [
        { yBase: 1.35, ySpread: 0.65, count: 12, lenMin: 2.35, lenMax: 2.95, droop: -0.25, lift: 0.24 },
        { yBase: 2.75, ySpread: 0.65, count: 11, lenMin: 1.85, lenMax: 2.4, droop: -0.18, lift: 0.28 },
        { yBase: 4.15, ySpread: 0.65, count: 10, lenMin: 1.3, lenMax: 1.78, droop: -0.1, lift: 0.32 },
        { yBase: 5.45, ySpread: 0.65, count: 9, lenMin: 0.72, lenMax: 1.15, droop: -0.04, lift: 0.34 },
      ];

      tierDefinitions.forEach((tier, tIdx) => {
        for (let b = 0; b < tier.count; b++) {
          const angle = (b / tier.count) * Math.PI * 2 + tIdx * 0.55 + (rng() - 0.5) * 0.28;
          const y0 = tier.yBase + (rng() - 0.5) * tier.ySpread;
          const len = tier.lenMin + rng() * (tier.lenMax - tier.lenMin);
          const start = new THREE.Vector3(Math.cos(angle) * 0.06, y0, Math.sin(angle) * 0.06);
          const mid = new THREE.Vector3(
            Math.cos(angle) * len * 0.52,
            y0 + tier.droop * 0.75 + (rng() - 0.5) * 0.14,
            Math.sin(angle) * len * 0.52,
          );
          const end = new THREE.Vector3(
            Math.cos(angle + (rng() - 0.5) * 0.18) * len,
            y0 + tier.lift + (rng() - 0.5) * 0.22,
            Math.sin(angle + (rng() - 0.5) * 0.18) * len,
          );

          branches.push({ start, mid, end, tier: tIdx, angle });

          const bCurve = new THREE.CatmullRomCurve3([start, mid, end]);
          // 40% thinner delicate pine branches
          const bRadius = Math.max(0.0085, (0.042 - tIdx * 0.007) * 0.6);
          skeletonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 10, bRadius, 5, false), barkMat));

          const subSide = b % 2 === 0 ? 1 : -1;
          const subAngle = angle + subSide * (0.42 + rng() * 0.22);
          const subLen = len * 0.45;
          const subEnd = new THREE.Vector3(
            mid.x + Math.cos(subAngle) * subLen,
            mid.y + 0.16 + (rng() - 0.5) * 0.12,
            mid.z + Math.sin(subAngle) * subLen,
          );
          const subCurve = new THREE.CatmullRomCurve3([mid, subEnd]);
          skeletonGroup.add(new THREE.Mesh(new THREE.TubeGeometry(subCurve, 5, bRadius * 0.55, 4, false), barkMat));
        }
      });

      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.2;
        const y0 = 6.2 + rng() * 0.45;
        const len = 0.35 + rng() * 0.25;
        const sPt = new THREE.Vector3(0, y0, 0);
        const ePt = new THREE.Vector3(Math.cos(a) * len, y0 + 0.28, Math.sin(a) * len);
        branches.push({ start: sPt, mid: sPt.clone().lerp(ePt, 0.5), end: ePt, tier: 4, angle: a });
      }
      treeRoot.add(skeletonGroup);

      // =========================================================================
      // B. 2× DENSIFIED CLUSTERED INK-PINE NEEDLE FOLIAGE (7,600 clustered tufts!)
      //    Lush multi-cluster distribution + full inner canopy density (translucent, never bald!)
      // =========================================================================
      const foliageCount = 7600;
      const fTreePos = new Float32Array(foliageCount * 3);
      const fNebulaPos = new Float32Array(foliageCount * 3);
      const fCurrPos = new Float32Array(foliageCount * 3);
      const fColors = new Float32Array(foliageCount * 3);
      const fPhases = new Float32Array(foliageCount);

      const colDeepPine = new THREE.Color(0x122b23);
      const colJadePine = new THREE.Color(0x204d40);
      const colMoonlitJade = new THREE.Color(0x4b8074);
      const colFrostTip = new THREE.Color(0x90bab1); // Cold moonlit frost-dusted needle tips (below Bloom 0.85)

      // Pre-generate organic foliage cluster centers along every branch so needles form lush natural clumps!
      interface ClusterCenter {
        pos: THREE.Vector3;
        radius: number;
        outerFactor: number;
      }
      const clusterCenters: ClusterCenter[] = [];
      branches.forEach((br) => {
        const numClumps = br.tier <= 1 ? 6 : 5;
        for (let c = 0; c < numClumps; c++) {
          const u = 0.14 + (c / (numClumps - 1)) * 0.86;
          const inv = 1 - u;
          const bx = inv * inv * br.start.x + 2 * inv * u * br.mid.x + u * u * br.end.x;
          const by = inv * inv * br.start.y + 2 * inv * u * br.mid.y + u * u * br.end.y;
          const bz = inv * inv * br.start.z + 2 * inv * u * br.mid.z + u * u * br.end.z;
          clusterCenters.push({
            pos: new THREE.Vector3(bx, by + (rng() - 0.35) * 0.12, bz),
            radius: 0.24 + (1 - br.tier * 0.12) * 0.26,
            outerFactor: u,
          });
        }
      });

      const branchFoliageCutoff = Math.floor(foliageCount * 0.72);

      for (let i = 0; i < foliageCount; i++) {
        let outerFactor = 0.5;
        if (i < branchFoliageCutoff) {
          // 72% lush clustered pine bough clumps hugging branches
          const cl = clusterCenters[i % clusterCenters.length];
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          const rad = Math.pow(rng(), 0.55) * cl.radius;
          fTreePos[i * 3] = cl.pos.x + Math.sin(phi) * Math.cos(theta) * rad;
          fTreePos[i * 3 + 1] = cl.pos.y + Math.cos(phi) * rad * 0.65;
          fTreePos[i * 3 + 2] = cl.pos.z + Math.sin(phi) * Math.sin(theta) * rad;
          outerFactor = cl.outerFactor;
        } else {
          // 28% rich interior canopy core clusters -> NO hollow gaps in center of tree!
          const t = Math.pow(rng(), 0.82);
          const y = 1.05 + t * 5.85;
          const maxR = (1 - t) * 1.85 + 0.12;
          const r = Math.sqrt(rng()) * maxR;
          const a = rng() * Math.PI * 2;
          fTreePos[i * 3] = Math.cos(a) * r;
          fTreePos[i * 3 + 1] = y;
          fTreePos[i * 3 + 2] = Math.sin(a) * r;
          outerFactor = (r / Math.max(0.15, maxR)) * 0.7;
        }

        // Nebula spiral galaxy coordinates
        const arm = i % 3;
        const nRad = 1.3 + Math.pow(rng(), 0.65) * 7.2;
        const nAngle = (arm * Math.PI * 2) / 3 + nRad * 0.55 + (rng() - 0.5) * 0.85;
        const nY = 3.7 + (rng() - 0.5) * (4.4 - nRad * 0.25);
        fNebulaPos[i * 3] = Math.cos(nAngle) * nRad;
        fNebulaPos[i * 3 + 1] = nY;
        fNebulaPos[i * 3 + 2] = Math.sin(nAngle) * nRad;

        fCurrPos[i * 3] = fTreePos[i * 3];
        fCurrPos[i * 3 + 1] = fTreePos[i * 3 + 1];
        fCurrPos[i * 3 + 2] = fTreePos[i * 3 + 2];
        fPhases[i] = rng() * Math.PI * 2;

        if (outerFactor > 0.78 && rng() < 0.44) _color.copy(colFrostTip);
        else if (outerFactor > 0.48 && rng() < 0.58) _color.copy(colMoonlitJade);
        else if (rng() < 0.62) _color.copy(colJadePine);
        else _color.copy(colDeepPine);

        fColors[i * 3] = _color.r;
        fColors[i * 3 + 1] = _color.g;
        fColors[i * 3 + 2] = _color.b;
      }

      const foliageGeo = new THREE.BufferGeometry();
      foliageGeo.setAttribute('position', new THREE.BufferAttribute(fCurrPos, 3));
      foliageGeo.setAttribute('color', new THREE.BufferAttribute(fColors, 3));
      const pineTuftTex = createPineNeedleTuftTexture();
      const foliageMat = new THREE.PointsMaterial({
        size: 0.4,
        map: pineTuftTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        sizeAttenuation: true,
      });
      const foliagePoints = new THREE.Points(foliageGeo, foliageMat);
      foliagePoints.frustumCulled = false;
      treeRoot.add(foliagePoints);

      // =========================================================================
      // C. NESTLED SPIRAL WARM STARLIGHT MICRO-DEW POINTS (inside pine boughs)
      // =========================================================================
      const dewCount = 240;
      const dTreePos = new Float32Array(dewCount * 3);
      const dNebulaPos = new Float32Array(dewCount * 3);
      const dCurrPos = new Float32Array(dewCount * 3);
      const dColors = new Float32Array(dewCount * 3);
      const dPhases = new Float32Array(dewCount);

      const colWarmGoldDew = new THREE.Color(0xc9a86a);
      const colWarmStarDew = new THREE.Color(0xfff1cc);
      const colJadeDew = new THREE.Color(0x9bd0c2);

      for (let i = 0; i < dewCount; i++) {
        if (i < 130) {
          const t = i / 130;
          const y = 1.15 + t * 5.75;
          const r = ((1 - t) * 2.38 + 0.14) * (0.86 + rng() * 0.22);
          const theta = t * Math.PI * 9.0 + (rng() - 0.5) * 0.24;
          dTreePos[i * 3] = Math.cos(theta) * r;
          dTreePos[i * 3 + 1] = y + (rng() - 0.5) * 0.12;
          dTreePos[i * 3 + 2] = Math.sin(theta) * r;
          _color.copy(i % 3 === 0 ? colWarmStarDew : colWarmGoldDew);
        } else {
          const br = branches[i % branches.length];
          const u = 0.65 + rng() * 0.35;
          const inv = 1 - u;
          dTreePos[i * 3] = inv * inv * br.start.x + 2 * inv * u * br.mid.x + u * u * br.end.x + (rng() - 0.5) * 0.16;
          dTreePos[i * 3 + 1] = inv * inv * br.start.y + 2 * inv * u * br.mid.y + u * u * br.end.y + (rng() - 0.5) * 0.14;
          dTreePos[i * 3 + 2] = inv * inv * br.start.z + 2 * inv * u * br.mid.z + u * u * br.end.z + (rng() - 0.5) * 0.16;
          _color.copy(i % 2 === 0 ? colJadeDew : colWarmStarDew);
        }

        const nR = 2.0 + rng() * 5.6;
        const nA = rng() * Math.PI * 2;
        dNebulaPos[i * 3] = Math.cos(nA) * nR;
        dNebulaPos[i * 3 + 1] = 3.6 + (rng() - 0.5) * 4.2;
        dNebulaPos[i * 3 + 2] = Math.sin(nA) * nR;

        dCurrPos[i * 3] = dTreePos[i * 3];
        dCurrPos[i * 3 + 1] = dTreePos[i * 3 + 1];
        dCurrPos[i * 3 + 2] = dTreePos[i * 3 + 2];
        dPhases[i] = rng() * Math.PI * 2;

        dColors[i * 3] = _color.r;
        dColors[i * 3 + 1] = _color.g;
        dColors[i * 3 + 2] = _color.b;
      }

      const dewGeo = new THREE.BufferGeometry();
      dewGeo.setAttribute('position', new THREE.BufferAttribute(dCurrPos, 3));
      dewGeo.setAttribute('color', new THREE.BufferAttribute(dColors, 3));
      const softSpriteTex = createSoftParticleTexture();
      const dewMat = new THREE.PointsMaterial({
        size: 0.14,
        map: softSpriteTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
      const dewPoints = new THREE.Points(dewGeo, dewMat);
      dewPoints.frustumCulled = false;
      treeRoot.add(dewPoints);

      // =========================================================================
      // D. SPARSE SLOW-FLOATING GOLDEN MICRO-DUST (75 particles, NO Bloom!)
      // =========================================================================
      const dustCount = 75;
      const dustPos = new Float32Array(dustCount * 3);
      const dustPhases = new Float32Array(dustCount);
      const dustRng = createRng(808);
      for (let i = 0; i < dustCount; i++) {
        const a = dustRng() * Math.PI * 2;
        const r = 1.4 + dustRng() * 5.2;
        dustPos[i * 3] = Math.cos(a) * r;
        dustPos[i * 3 + 1] = 0.6 + dustRng() * 7.2;
        dustPos[i * 3 + 2] = Math.sin(a) * r;
        dustPhases[i] = dustRng() * Math.PI * 2;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
      // Muted antique gold #A58954 with NormalBlending -> luminance ~0.58, NEVER blooms!
      const dustMat = new THREE.PointsMaterial({
        size: 0.072,
        map: softSpriteTex,
        color: 0xa58954,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: THREE.NormalBlending,
        sizeAttenuation: true,
      });
      const goldDustPoints = new THREE.Points(dustGeo, dustMat);
      goldDustPoints.frustumCulled = false;
      scene.add(goldDustPoints);

      // =========================================================================
      // E. EXISTING 58 PBR ORNAMENT BALLS (Count unchanged!)
      // =========================================================================
      const ballGeo = new THREE.SphereGeometry(1, 24, 18);

      const matteGoldMat = new THREE.MeshStandardMaterial({
        color: 0xc9a86a,
        metalness: 0.88,
        roughness: 0.42,
      });
      const mirrorGoldMat = new THREE.MeshStandardMaterial({
        color: 0xd4b77e,
        metalness: 0.96,
        roughness: 0.12,
      });
      const frostedRedMat = new THREE.MeshStandardMaterial({
        color: 0xb03a2e,
        metalness: 0.15,
        roughness: 0.58,
      });
      const firGreenBallMat = new THREE.MeshStandardMaterial({
        color: 0x1e3d34,
        metalness: 0.18,
        roughness: 0.46,
      });

      const buildTieredOrnaments = (
        sizes: number[],
        material: THREE.Material,
        seedOffset: number,
      ) => {
        const count = sizes.length;
        const mesh = new THREE.InstancedMesh(ballGeo, material, count);
        mesh.frustumCulled = false;
        mesh.castShadow = !isSoftwareGl;
        const items: MorphItemData[] = [];
        const localRng = createRng(seedOffset);
        const goldenAngle = 2.3999632;

        for (let i = 0; i < count; i++) {
          const br = branches[(i * 3 + seedOffset) % branches.length];
          const u = 0.45 + localRng() * 0.45;
          const inv = 1 - u;
          const bx = inv * inv * br.start.x + 2 * inv * u * br.mid.x + u * u * br.end.x;
          const by = inv * inv * br.start.y + 2 * inv * u * br.mid.y + u * u * br.end.y;
          const bz = inv * inv * br.start.z + 2 * inv * u * br.mid.z + u * u * br.end.z;

          const treePos = new THREE.Vector3(
            bx + (localRng() - 0.5) * 0.22,
            by - 0.08 + (localRng() - 0.5) * 0.14,
            bz + (localRng() - 0.5) * 0.22,
          );

          const nR = 2.6 + localRng() * 4.8;
          const nTheta = i * goldenAngle + seedOffset;
          const nebulaPos = new THREE.Vector3(
            Math.cos(nTheta) * nR,
            3.5 + (localRng() - 0.5) * 3.6,
            Math.sin(nTheta) * nR,
          );

          items.push({
            treePos,
            nebulaPos,
            baseScale: sizes[i],
            phase: localRng() * Math.PI * 2,
            rotY: nTheta,
          });
        }
        treeRoot.add(mesh);
        return { mesh, items };
      };

      const L = 0.145;
      const M = 0.095;
      const S = 0.055;

      const ornamentGroups = [
        buildTieredOrnaments(
          [L, L, L, L, M, M, M, M, M, M, S, S, S, S, S, S, S, S, S, S],
          matteGoldMat,
          111,
        ),
        buildTieredOrnaments([L, L, M, M, M, S, S, S, S, S], mirrorGoldMat, 222),
        buildTieredOrnaments([L, L, M, M, M, M, S, S, S, S, S, S], frostedRedMat, 333),
        buildTieredOrnaments(
          [L, L, M, M, M, M, M, S, S, S, S, S, S, S, S, S],
          firGreenBallMat,
          444,
        ),
      ];

      // =========================================================================
      // F. EXISTING 10 GOLDEN OSMANTHUS SPRAYS + 4 WARM RED LANTERNS + 3 GOLDEN LAUREL WREATHS + SCHOLAR HATS
      // =========================================================================
      const goldLeafMat = new THREE.MeshStandardMaterial({
        color: 0xc9a86a,
        metalness: 0.88,
        roughness: 0.34,
        side: THREE.DoubleSide,
      });
      const goldBudMat = new THREE.MeshStandardMaterial({
        color: 0xd4b77e,
        metalness: 0.94,
        roughness: 0.18,
        emissive: 0xc9a86a,
        emissiveIntensity: 0.35,
      });
      const darkJadeHatMat = new THREE.MeshStandardMaterial({
        color: 0x1d342e,
        metalness: 0.32,
        roughness: 0.42,
      });
      // Warm crimson silk lantern material (glows warmly without blowing out!)
      const lanternSilkMat = new THREE.MeshStandardMaterial({
        color: 0xb03a2e,
        roughness: 0.52,
        metalness: 0.08,
        emissive: 0xd45b28,
        emissiveIntensity: 0.62,
      });

      const osmanthusSprayNodes: { group: THREE.Group; data: MorphItemData }[] = [];
      const sprayBranchIndices = [0, 3, 6, 9, 13, 16, 19, 23, 27, 31];
      sprayBranchIndices.forEach((bIdx, idx) => {
        const br = branches[bIdx % branches.length];
        const spray = createGoldenOsmanthusSpray(goldLeafMat, goldBudMat);
        const treePos = br.end.clone().multiplyScalar(0.86);
        const rotY = Math.atan2(treePos.x, treePos.z) - Math.PI / 2;
        spray.position.copy(treePos);
        spray.rotation.y = rotY;
        const scaleVal = 0.72 + (idx % 3) * 0.14;
        spray.scale.setScalar(scaleVal);
        treeRoot.add(spray);

        const nR = 3.2 + (idx % 4) * 0.9;
        const nA = br.angle;
        osmanthusSprayNodes.push({
          group: spray,
          data: {
            treePos,
            nebulaPos: new THREE.Vector3(Math.cos(nA) * nR, 3.2 + (idx % 3) * 0.9, Math.sin(nA) * nR),
            baseScale: scaleVal,
            phase: idx * 0.9,
            rotY,
          },
        });
      });

      // 4 Traditional Red Lanterns hanging in mid-lower tier with subtle warm local glow!
      const lanternNodes: { group: THREE.Group; data: MorphItemData }[] = [];
      const lanternSlots = [
        { ang: -0.92, y: 4.15, r: 1.82 }, // Upper-left visible front lantern
        { ang: -0.45, y: 3.15, r: 2.15 }, // Mid-left front lantern
        { ang: 0.72, y: 2.35, r: 2.48 },  // Lower-right front lantern
        { ang: 1.48, y: 3.65, r: 1.96 },  // Right-side mid lantern
      ];
      lanternSlots.forEach((slot, idx) => {
        const lantern = createRedLantern(lanternSilkMat, goldLeafMat, frostedRedMat);
        // Add gentle warm short-range point light inside the front 2 lanterns for warm pine needle glow
        if (idx < 3) {
          const warmLight = new THREE.PointLight(0xffa654, 0.72, 2.8, 2.0);
          warmLight.position.set(0, -0.02, 0.08);
          lantern.add(warmLight);
        }
        const treePos = new THREE.Vector3(Math.sin(slot.ang) * slot.r, slot.y, Math.cos(slot.ang) * slot.r);
        const nebulaPos = new THREE.Vector3(
          Math.sin(slot.ang) * 4.1,
          3.1 + (idx - 1.5) * 0.65,
          Math.cos(slot.ang) * 4.1,
        );
        lantern.position.copy(treePos);
        treeRoot.add(lantern);
        lanternNodes.push({
          group: lantern,
          data: {
            treePos,
            nebulaPos,
            baseScale: 1.0,
            phase: idx * 1.4 + 0.3,
            rotY: slot.ang,
          },
        });
      });

      // 3 Delicate Golden Laurel Wreath Charms (金色桂冠小挂饰) nestled in foliage gaps!
      const wreathNodes: { group: THREE.Group; data: MorphItemData }[] = [];
      const wreathSlots = [
        { ang: -0.82, y: 3.65, r: 2.02 }, // Front-left mid gap
        { ang: -0.22, y: 2.68, r: 2.24 }, // Front-center lower gap
        { ang: 0.92, y: 3.12, r: 2.12 },  // Front-right mid-lower gap
      ];
      wreathSlots.forEach((slot, idx) => {
        const wreath = createGoldenLaurelWreath(goldLeafMat);
        const treePos = new THREE.Vector3(Math.sin(slot.ang) * slot.r, slot.y, Math.cos(slot.ang) * slot.r);
        const nebulaPos = new THREE.Vector3(
          Math.sin(slot.ang) * 3.85,
          3.4 + (idx - 1) * 0.75,
          Math.cos(slot.ang) * 3.85,
        );
        wreath.position.copy(treePos);
        wreath.rotation.y = slot.ang;
        treeRoot.add(wreath);
        wreathNodes.push({
          group: wreath,
          data: {
            treePos,
            nebulaPos,
            baseScale: 1.0,
            phase: idx * 1.7 + 0.5,
            rotY: slot.ang,
          },
        });
      });

      // 3 Scholar Hat Charms
      const scholarHatNodes: { group: THREE.Group; data: MorphItemData }[] = [];
      const hatAngles = [-0.72, 2.15, -2.25];
      hatAngles.forEach((ang, idx) => {
        const charm = createScholarHatCharm(goldLeafMat, darkJadeHatMat, frostedRedMat);
        const y = idx === 0 ? 3.25 : 3.6 + idx * 0.35;
        const r = idx === 0 ? 2.28 : 1.95;
        const treePos = new THREE.Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);
        const nebulaPos = new THREE.Vector3(Math.sin(ang) * 4.4, 3.6 + (idx - 1) * 0.7, Math.cos(ang) * 4.4);
        charm.position.copy(treePos);
        charm.rotation.y = ang;
        treeRoot.add(charm);
        scholarHatNodes.push({
          group: charm,
          data: {
            treePos,
            nebulaPos,
            baseScale: 1.0,
            phase: idx * 1.6,
            rotY: ang,
          },
        });
      });

      // =========================================================================
      // G. RESTRAINED TREE-TOP STAR (SIZE UNCHANGED!)
      // =========================================================================
      const starGroup = new THREE.Group();
      const starGoldMat = new THREE.MeshStandardMaterial({
        color: 0xc9a86a,
        metalness: 0.94,
        roughness: 0.16,
        emissive: 0xc9a86a,
        emissiveIntensity: 0.42,
      });
      const starCoreMat = new THREE.MeshStandardMaterial({
        color: 0xfff1cc,
        emissive: 0xfff1cc,
        emissiveIntensity: 0.96,
        roughness: 0.25,
        metalness: 0.3,
      });
      const spikeGeo = new THREE.OctahedronGeometry(0.072, 0);
      spikeGeo.scale(0.45, 2.35, 0.45);
      const spikeA = new THREE.Mesh(spikeGeo, starGoldMat);
      const spikeB = new THREE.Mesh(spikeGeo, starGoldMat);
      spikeB.rotation.z = Math.PI / 2;
      const spikeC = new THREE.Mesh(spikeGeo, starGoldMat);
      spikeC.rotation.x = Math.PI / 2;
      const diagGeo = new THREE.OctahedronGeometry(0.055, 0);
      diagGeo.scale(0.4, 1.5, 0.4);
      const diag1 = new THREE.Mesh(diagGeo, starGoldMat);
      diag1.rotation.z = Math.PI / 4;
      const diag2 = new THREE.Mesh(diagGeo, starGoldMat);
      diag2.rotation.z = -Math.PI / 4;
      const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), starCoreMat);
      starGroup.add(spikeA, spikeB, spikeC, diag1, diag2, starCore);
      const starTreePos = new THREE.Vector3(0, 7.22, 0);
      const starNebulaPos = new THREE.Vector3(0, 6.25, 0);
      starGroup.position.copy(starTreePos);
      treeRoot.add(starGroup);

      scene.traverse((object) => {
        if (object instanceof THREE.Light) object.layers.enable(READABLE_TEXT_LAYER);
      });

      // =========================================================================
      // H. CENTERPIECE IMPERIAL SCROLL ("金榜题名" — POSITION & SIZE UNCHANGED!)
      // =========================================================================
      const scrollGroup = new THREE.Group();
      let scrollTexture = createImperialScrollTexture(maxAnisotropy);
      const scrollPlaneMat = new THREE.MeshStandardMaterial({
        map: scrollTexture,
        emissive: 0xffffff,
        emissiveMap: scrollTexture,
        emissiveIntensity: 0.12,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.2,
        side: THREE.DoubleSide,
      });
      const scrollW = 1.02;
      const scrollH = 2.24;
      const scrollPlaneGeo = new THREE.PlaneGeometry(scrollW, scrollH);
      const scrollPlaneMesh = new THREE.Mesh(scrollPlaneGeo, scrollPlaneMat);
      scrollPlaneMesh.userData.wishId = IMPERIAL_SCROLL_ID;
      scrollPlaneMesh.layers.set(READABLE_TEXT_LAYER);
      scrollGroup.add(scrollPlaneMesh);

      const ebonyMat = new THREE.MeshStandardMaterial({
        color: 0x1b1512,
        roughness: 0.58,
        metalness: 0.16,
      });
      const rollerGeo = new THREE.CylinderGeometry(0.038, 0.038, scrollW + 0.14, 14);
      rollerGeo.rotateZ(Math.PI / 2);
      const topRoller = new THREE.Mesh(rollerGeo, ebonyMat);
      topRoller.position.y = scrollH / 2 + 0.015;
      const bottomRoller = new THREE.Mesh(rollerGeo, ebonyMat);
      bottomRoller.position.y = -(scrollH / 2 + 0.015);
      scrollGroup.add(topRoller, bottomRoller);

      const capGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.075, 14);
      capGeo.rotateZ(Math.PI / 2);
      [scrollH / 2 + 0.015, -(scrollH / 2 + 0.015)].forEach((ry) => {
        [-(scrollW / 2 + 0.09), scrollW / 2 + 0.09].forEach((rx) => {
          const cap = new THREE.Mesh(capGeo, matteGoldMat);
          cap.position.set(rx, ry, 0);
          scrollGroup.add(cap);
        });
      });

      const cordMat = new THREE.MeshStandardMaterial({
        color: 0xb03a2e,
        roughness: 0.65,
        metalness: 0.05,
      });
      const knotMesh = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 8, 16), cordMat);
      knotMesh.position.set(0, scrollH / 2 + 0.1, 0.01);
      const tieCordL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.44, 6), cordMat);
      tieCordL.position.set(-0.16, scrollH / 2 + 0.18, 0);
      tieCordL.rotation.z = -0.82;
      const tieCordR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.44, 6), cordMat);
      tieCordR.position.set(0.16, scrollH / 2 + 0.18, 0);
      tieCordR.rotation.z = 0.82;
      scrollGroup.add(knotMesh, tieCordL, tieCordR);

      [-0.28, 0.28].forEach((tx) => {
        const tCord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 5), matteGoldMat);
        tCord.position.set(tx, -(scrollH / 2 + 0.14), 0);
        const tDrop = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 8), matteGoldMat);
        tDrop.position.set(tx, -(scrollH / 2 + 0.32), 0);
        scrollGroup.add(tCord, tDrop);
      });

      // Keep Imperial Scroll position & size completely unchanged!
      const scrollTreePos = new THREE.Vector3(0.58, 4.18, 2.02);
      const scrollNebulaPos = new THREE.Vector3(0, 4.15, 3.65);
      scrollGroup.position.copy(scrollTreePos);
      scrollGroup.rotation.y = 0.22;
      treeRoot.add(scrollGroup);

      // =========================================================================
      // I. 7 BALANCED VERTICAL XUAN WISH SLIPS (Spread across BOTH Left & Right sides!)
      // =========================================================================
      const slipsContainer = new THREE.Group();
      treeRoot.add(slipsContainer);
      let slipNodes: HangingSlipNode[] = [];
      const slipW = 0.56;
      const slipH = 1.28;
      const slipGeo = new THREE.PlaneGeometry(slipW, slipH);
      const slipBarGeo = new THREE.CylinderGeometry(0.015, 0.015, slipW + 0.06, 8);
      slipBarGeo.rotateZ(Math.PI / 2);
      const slipWireGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.34, 5);

      const clearSlips = () => {
        slipNodes.forEach((node) => {
          slipsContainer.remove(node.group);
          node.texture.dispose();
          (node.hitMesh.material as THREE.Material).dispose();
        });
        slipNodes = [];
      };

      const buildSlips = (wishList: WishCard[]) => {
        clearSlips();
        const total = Math.max(1, wishList.length);
        // 7 balanced spiral slots across LEFT and RIGHT flanks so white vertical slips frame BOTH sides clearly!
        const curatedSlots = [
          { theta: -0.52, y: 2.25, r: 2.48 }, // Front-left lower (hero white slip)
          { theta: 1.05, y: 1.95, r: 2.64 },  // Front-right lower (balances left!)
          { theta: -1.16, y: 4.45, r: 1.76 }, // Left upper-mid
          { theta: 1.38, y: 3.45, r: 2.05 },  // Right mid (balances left!)
          { theta: -1.58, y: 2.85, r: 2.38 }, // Far-left mid-lower
          { theta: 2.48, y: 3.95, r: 1.94 },  // Rear-right upper
          { theta: -2.42, y: 3.35, r: 2.18 }, // Rear-left mid
        ];

        wishList.forEach((wish, idx) => {
          const grp = new THREE.Group();
          const tex = createWishSlipTexture(wish, maxAnisotropy);
          const mat = new THREE.MeshStandardMaterial({
            map: tex,
            emissive: 0xffffff,
            emissiveMap: tex,
            emissiveIntensity: 0.12,
            roughness: 0.92,
            metalness: 0.02,
            envMapIntensity: 0.18,
            side: THREE.DoubleSide,
          });
          const plane = new THREE.Mesh(slipGeo, mat);
          plane.userData.wishId = wish.id;
          plane.layers.set(READABLE_TEXT_LAYER);

          const topBar = new THREE.Mesh(slipBarGeo, matteGoldMat);
          topBar.position.y = slipH / 2 + 0.01;
          const wire = new THREE.Mesh(slipWireGeo, matteGoldMat);
          wire.position.y = slipH / 2 + 0.18;
          grp.add(plane, topBar, wire);

          let treePos: THREE.Vector3;
          let rotY: number;
          if (idx < curatedSlots.length) {
            const slot = curatedSlots[idx];
            treePos = new THREE.Vector3(Math.sin(slot.theta) * slot.r, slot.y, Math.cos(slot.theta) * slot.r);
            rotY = slot.theta;
          } else {
            const extraIdx = idx - curatedSlots.length;
            const theta = 0.85 + extraIdx * 1.15;
            const tierT = 0.18 + ((extraIdx * 0.23) % 0.56);
            const y = 1.85 + tierT * 3.8;
            const r = (1 - tierT) * 2.58 + 0.45;
            treePos = new THREE.Vector3(Math.sin(theta) * r, y, Math.cos(theta) * r);
            rotY = theta;
          }

          const nAngle = 0.58 + (idx / total) * (Math.PI * 2 - 0.85);
          const nR = 3.9 + (idx % 2) * 1.05;
          const nY = 3.2 + Math.sin(idx * 1.4) * 1.25;
          const nebulaPos = new THREE.Vector3(Math.sin(nAngle) * nR, nY, Math.cos(nAngle) * nR);

          grp.position.copy(treePos);
          grp.rotation.y = rotY;
          slipsContainer.add(grp);

          slipNodes.push({
            id: wish.id,
            group: grp,
            hitMesh: plane,
            texture: tex,
            treePos,
            nebulaPos,
            treeRotY: rotY,
            phase: idx * 0.95 + 0.4,
          });
        });
      };

      buildSlips(wishesRef.current);

      const refreshFontsTextures = () => {
        const nextScrollTex = createImperialScrollTexture(maxAnisotropy);
        scrollPlaneMat.map = nextScrollTex;
        scrollPlaneMat.needsUpdate = true;
        scrollTexture.dispose();
        scrollTexture = nextScrollTex;
        buildSlips(wishesRef.current);
      };

      if (document.fonts && document.fonts.ready) {
        void document.fonts.ready.then(() => {
          return document.fonts
            .load('400 72px "Ma Shan Zheng"')
            .catch(() => undefined)
            .then(() => {
              if (!disposed) {
                refreshFontsTextures();
              }
            });
        });
      }

      // =========================================================================
      // J. THREE-LAYER DEPTH-OF-FIELD COLD-CYAN SNOWFALL (#DCE8E6, NO BLOOM)
      // =========================================================================
      const snowSharpTex = createSnowflakeTexture(false);
      const snowBokehTex = createSnowflakeTexture(true);

      interface SnowLayer {
        points: THREE.Points;
        mat: THREE.PointsMaterial;
        geo: THREE.BufferGeometry;
        vel: Float32Array;
        count: number;
        baseOpacity: number;
        spreadX: number;
      }

      const createSnowLayer = (
        count: number,
        size: number,
        speedMin: number,
        speedMax: number,
        baseOpacity: number,
        texture: THREE.CanvasTexture,
        spreadX: number,
        zMin: number,
        zMax: number,
        seed: number,
      ): SnowLayer => {
        const sRng = createRng(seed);
        const pos = new Float32Array(count * 3);
        const vel = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          pos[i * 3] = (sRng() - 0.5) * spreadX;
          pos[i * 3 + 1] = sRng() * 16;
          pos[i * 3 + 2] = zMin + sRng() * (zMax - zMin);
          vel[i * 3] = (sRng() - 0.5) * 0.22 - 0.08;
          vel[i * 3 + 1] = -(speedMin + sRng() * (speedMax - speedMin));
          vel[i * 3 + 2] = (sRng() - 0.5) * 0.16;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const mat = new THREE.PointsMaterial({
          size,
          map: texture,
          color: 0xdce8e6,
          transparent: true,
          opacity: snowEnabledRef.current ? baseOpacity : 0,
          depthWrite: false,
        });
        const points = new THREE.Points(geo, mat);
        points.frustumCulled = false;
        scene.add(points);
        return { points, mat, geo, vel, count, baseOpacity, spreadX };
      };

      const snowLayers: SnowLayer[] = [
        createSnowLayer(520, 0.085, 0.22, 0.36, 0.42, snowSharpTex, 32, -16, -2, 701),
        createSnowLayer(380, 0.155, 0.42, 0.64, 0.56, snowSharpTex, 22, -4, 6, 702),
        createSnowLayer(140, 0.34, 0.72, 1.05, 0.44, snowBokehTex, 15, 5, 10.5, 703),
      ];

      // =========================================================================
      // RAYCASTING & CAMERA FOCUS CHOREOGRAPHY
      // =========================================================================
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(READABLE_TEXT_LAYER);
      const pointer = new THREE.Vector2();
      let lastHoverRaycast = 0;
      let pointerDownX = 0;
      let pointerDownY = 0;

      let focusCameraActive = false;
      const desiredCamPos = defaultCamPos.clone();
      const desiredTarget = defaultTarget.clone();

      const cancelCameraScript = () => {
        focusCameraActive = false;
      };
      controls.addEventListener('start', cancelCameraScript);

      const getClickableMeshes = (): THREE.Object3D[] => {
        const list: THREE.Object3D[] = [scrollPlaneMesh];
        for (let i = 0; i < slipNodes.length; i++) {
          list.push(slipNodes[i].hitMesh);
        }
        return list;
      };

      const updatePointer = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (ev: PointerEvent) => {
        pointerDownX = ev.clientX;
        pointerDownY = ev.clientY;
      };

      const onPointerMove = (ev: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverRaycast < 65) return;
        lastHoverRaycast = now;
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(getClickableMeshes(), false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      };

      const onPointerUp = (ev: PointerEvent) => {
        const dist = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
        if (dist > 6) return;
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(getClickableMeshes(), false);
        if (hits.length > 0) {
          const wishId = hits[0].object.userData.wishId as string | undefined;
          if (wishId) {
            onSelectWishRef.current(wishId);
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const pickNearestWishId = (): string => {
        let bestId = IMPERIAL_SCROLL_ID;
        scrollGroup.getWorldPosition(_v1);
        let bestDist = _v1.distanceTo(camera.position);

        for (let i = 0; i < slipNodes.length; i++) {
          slipNodes[i].group.getWorldPosition(_v1);
          const d = _v1.distanceTo(camera.position);
          if (d < bestDist) {
            bestDist = d;
            bestId = slipNodes[i].id;
          }
        }
        return bestId;
      };

      const computeFocusCameraForId = (id: string) => {
        let targetObj: THREE.Object3D = scrollGroup;
        if (id !== IMPERIAL_SCROLL_ID) {
          const found = slipNodes.find((n) => n.id === id);
          if (found) targetObj = found.group;
        }
        targetObj.getWorldPosition(_v1);
        _v2.set(_v1.x, 0, _v1.z);
        if (_v2.lengthSq() < 0.01) _v2.set(0, 0, 1);
        _v2.normalize();
        const distOut = id === IMPERIAL_SCROLL_ID ? 4.4 : 3.4;
        desiredTarget.copy(_v1);
        desiredCamPos.set(_v1.x + _v2.x * distOut, _v1.y + 0.12, _v1.z + _v2.z * distOut);
        focusCameraActive = true;
      };

      let prevActiveWishId: string | null = null;

      const renderScene = () => {
        if (isSoftwareGl || !composer) {
          camera.layers.enable(READABLE_TEXT_LAYER);
          renderer.render(scene, camera);
          camera.layers.disable(READABLE_TEXT_LAYER);
        } else {
          composer.render();
        }
      };

      const captureSnapshot = (): string | null => {
        try {
          renderScene();
          return renderer.domElement.toDataURL('image/png');
        } catch {
          return null;
        }
      };

      const resetCamera = () => {
        treeRoot.rotation.y = 0;
        desiredCamPos.copy(defaultCamPos);
        desiredTarget.copy(defaultTarget);
        focusCameraActive = true;
      };

      engineRef.current = {
        captureSnapshot,
        resetCamera,
        pickNearestWishId,
        syncWishes: buildSlips,
        refreshFontsTextures,
      };

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const onContextLost = (e: Event) => {
        e.preventDefault();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        const nextHomeZ = homeDistanceForAspect(camera.aspect);
        if (Math.abs(defaultCamPos.z - nextHomeZ) > 0.01) {
          const distanceDelta = nextHomeZ - defaultCamPos.z;
          defaultCamPos.z = nextHomeZ;
          if (!focusCameraActive && !activeWishIdRef.current) {
            camera.position.z += distanceDelta;
          }
        }
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer) composer.setSize(w, h);
        if (bloomPass) bloomPass.resolution.set(w, h);
      };
      window.addEventListener('resize', onResize);

      // =========================================================================
      // ANIMATION LOOP
      // =========================================================================
      let disposed = false;
      let frameId = 0;
      let morphProgress = morphModeRef.current === 'nebula' ? 1 : 0;
      let spinVelocity = autoRotateRef.current ? 0.085 : 0;
      let lastTime = performance.now();
      let elapsed = 0;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const delta = Math.min(0.08, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += reducedMotionRef.current ? 0 : delta;

        const currActive = activeWishIdRef.current;
        if (currActive !== prevActiveWishId) {
          if (currActive) {
            computeFocusCameraForId(currActive);
          } else if (prevActiveWishId) {
            desiredCamPos.copy(defaultCamPos);
            desiredTarget.copy(defaultTarget);
            focusCameraActive = true;
          }
          prevActiveWishId = currActive;
        }

        const targetMorph = morphModeRef.current === 'nebula' ? 1 : 0;
        morphProgress = THREE.MathUtils.damp(morphProgress, targetMorph, 3.2, delta);

        const mCfg = MOOD_CONFIGS[moodRef.current];
        _color.setHex(mCfg.moonColor);
        moonKeyLight.color.lerp(_color, Math.min(1, delta * 3));
        moonKeyLight.intensity = THREE.MathUtils.damp(moonKeyLight.intensity, mCfg.moonIntensity, 3, delta);

        _color.setHex(mCfg.goldPointColor);
        goldPointScroll.color.lerp(_color, Math.min(1, delta * 3));
        goldPointOrnaments.color.lerp(_color, Math.min(1, delta * 3));
        goldPointScroll.intensity = THREE.MathUtils.damp(
          goldPointScroll.intensity,
          mCfg.goldPointIntensity * 0.92,
          3,
          delta,
        );
        goldPointOrnaments.intensity = THREE.MathUtils.damp(
          goldPointOrnaments.intensity,
          mCfg.goldPointIntensity * 0.78,
          3,
          delta,
        );
        hemiLight.intensity = THREE.MathUtils.damp(
          hemiLight.intensity,
          THREE.MathUtils.clamp(mCfg.ambientIntensity, 0.22, 0.28),
          3,
          delta,
        );

        const g = gestureRef.current;
        let targetSpin = currActive || !autoRotateRef.current || reducedMotionRef.current ? 0.0 : 0.085;
        if (g.detected && !currActive) {
          targetSpin = g.handX * 1.45;
        }
        spinVelocity = THREE.MathUtils.damp(spinVelocity, targetSpin, 4.0, delta);
        treeRoot.rotation.y += spinVelocity * delta;

        const branchFade = THREE.MathUtils.clamp(1 - morphProgress * 1.5, 0, 1);
        skeletonGroup.visible = branchFade > 0.02;
        barkMat.opacity = branchFade;

        // Subtle drift of ground ink mist planes facing camera horizontally
        for (let i = 0; i < mistPlanes.length; i++) {
          const mp = mistPlanes[i];
          mp.mesh.position.x = mp.baseX + Math.sin(elapsed * mp.speed + mp.phase) * 0.95;
          mp.mesh.lookAt(camera.position.x, mp.mesh.position.y, camera.position.z);
        }

        // Slow upward/gentle sway of sparse golden micro-dust (no Bloom)
        const dustAttr = dustGeo.attributes.position as THREE.BufferAttribute;
        const dustArr = dustAttr.array as Float32Array;
        for (let i = 0; i < dustCount; i++) {
          const i3 = i * 3;
          const ph = dustPhases[i];
          dustArr[i3] += Math.sin(elapsed * 0.28 + ph) * 0.06 * delta;
          dustArr[i3 + 1] += 0.09 * delta;
          dustArr[i3 + 2] += Math.cos(elapsed * 0.24 + ph) * 0.06 * delta;
          if (dustArr[i3 + 1] > 8.2) {
            dustArr[i3 + 1] = 0.5;
          }
        }
        dustAttr.needsUpdate = true;

        // Morph 7,600 clustered pine foliage particles
        const fAttr = foliageGeo.attributes.position as THREE.BufferAttribute;
        const fArr = fAttr.array as Float32Array;
        const fDrift = 0.02 + morphProgress * 0.12;
        for (let i = 0; i < foliageCount; i++) {
          const i3 = i * 3;
          const ph = fPhases[i];
          fArr[i3] = THREE.MathUtils.lerp(fTreePos[i3], fNebulaPos[i3], morphProgress) + Math.sin(elapsed * 0.75 + ph) * fDrift;
          fArr[i3 + 1] = THREE.MathUtils.lerp(fTreePos[i3 + 1], fNebulaPos[i3 + 1], morphProgress) + Math.cos(elapsed * 0.65 + ph) * fDrift;
          fArr[i3 + 2] = THREE.MathUtils.lerp(fTreePos[i3 + 2], fNebulaPos[i3 + 2], morphProgress) + Math.sin(elapsed * 0.6 + ph * 1.2) * fDrift;
        }
        fAttr.needsUpdate = true;

        // Morph spiral warm starlight dew points
        const dAttr = dewGeo.attributes.position as THREE.BufferAttribute;
        const dArr = dAttr.array as Float32Array;
        const dDrift = 0.015 + morphProgress * 0.1;
        for (let i = 0; i < dewCount; i++) {
          const i3 = i * 3;
          const ph = dPhases[i];
          dArr[i3] = THREE.MathUtils.lerp(dTreePos[i3], dNebulaPos[i3], morphProgress) + Math.sin(elapsed * 1.1 + ph) * dDrift;
          dArr[i3 + 1] = THREE.MathUtils.lerp(dTreePos[i3 + 1], dNebulaPos[i3 + 1], morphProgress) + Math.cos(elapsed * 0.9 + ph) * dDrift;
          dArr[i3 + 2] = THREE.MathUtils.lerp(dTreePos[i3 + 2], dNebulaPos[i3 + 2], morphProgress) + Math.sin(elapsed * 0.8 + ph) * dDrift;
        }
        dAttr.needsUpdate = true;

        // Morph 4 PBR tiered ornament groups
        for (let gIdx = 0; gIdx < ornamentGroups.length; gIdx++) {
          const { mesh, items } = ornamentGroups[gIdx];
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            _v1.lerpVectors(it.treePos, it.nebulaPos, morphProgress);
            _v1.y += Math.sin(elapsed * 1.0 + it.phase) * (0.012 + morphProgress * 0.08);
            const s = it.baseScale * (1 - morphProgress * 0.1);
            _scale.set(s, s, s);
            _euler.set(0, it.rotY + elapsed * 0.2, 0);
            _quat.setFromEuler(_euler);
            _mat4.compose(_v1, _quat, _scale);
            mesh.setMatrixAt(i, _mat4);
          }
          mesh.instanceMatrix.needsUpdate = true;
        }

        // Morph Golden Osmanthus Sprays
        for (let i = 0; i < osmanthusSprayNodes.length; i++) {
          const { group, data } = osmanthusSprayNodes[i];
          group.position.lerpVectors(data.treePos, data.nebulaPos, morphProgress);
          group.position.y += Math.sin(elapsed * 1.1 + data.phase) * (0.015 + morphProgress * 0.08);
          group.rotation.y = data.rotY + Math.sin(elapsed * 0.5 + data.phase) * 0.08;
        }

        // Morph 4 Warm Red Lanterns
        for (let i = 0; i < lanternNodes.length; i++) {
          const { group, data } = lanternNodes[i];
          group.position.lerpVectors(data.treePos, data.nebulaPos, morphProgress);
          group.position.y += Math.sin(elapsed * 0.9 + data.phase) * (0.018 + morphProgress * 0.08);
          group.rotation.z = Math.sin(elapsed * 0.7 + data.phase) * 0.04;
        }

        // Morph 3 Golden Laurel Wreaths
        for (let i = 0; i < wreathNodes.length; i++) {
          const { group, data } = wreathNodes[i];
          group.position.lerpVectors(data.treePos, data.nebulaPos, morphProgress);
          group.position.y += Math.sin(elapsed * 1.0 + data.phase) * (0.016 + morphProgress * 0.08);
          group.rotation.y = data.rotY + Math.sin(elapsed * 0.6 + data.phase) * 0.12;
        }

        // Morph Scholar Hat Charms
        for (let i = 0; i < scholarHatNodes.length; i++) {
          const { group, data } = scholarHatNodes[i];
          group.position.lerpVectors(data.treePos, data.nebulaPos, morphProgress);
          group.position.y += Math.sin(elapsed * 0.95 + data.phase) * (0.018 + morphProgress * 0.08);
          group.rotation.y = data.rotY + Math.sin(elapsed * 0.6 + data.phase) * 0.16;
          group.rotation.z = Math.sin(elapsed * 0.8 + data.phase) * 0.04;
        }

        // Morph Tree-Top Star
        starGroup.position.lerpVectors(starTreePos, starNebulaPos, morphProgress);
        starGroup.rotation.y = elapsed * 0.28;
        starGroup.scale.setScalar(1 + Math.sin(elapsed * 1.6) * 0.025);

        // Morph Imperial Scroll ("金榜题名")
        scrollGroup.position.lerpVectors(scrollTreePos, scrollNebulaPos, morphProgress);
        scrollGroup.position.y += Math.sin(elapsed * 0.85) * 0.022;
        scrollGroup.rotation.y = 0.22 * (1 - morphProgress) + Math.sin(elapsed * 0.5) * 0.05;
        scrollGroup.rotation.z = Math.sin(elapsed * 0.65) * 0.016;

        // Morph Vertical Xuan Wish Slips
        for (let i = 0; i < slipNodes.length; i++) {
          const node = slipNodes[i];
          node.group.position.lerpVectors(node.treePos, node.nebulaPos, morphProgress);
          node.group.position.y += Math.sin(elapsed * 0.95 + node.phase) * (0.018 + morphProgress * 0.065);
          node.group.rotation.y = node.treeRotY + Math.sin(elapsed * 0.55 + node.phase) * 0.09;
          node.group.rotation.z = Math.sin(elapsed * 0.72 + node.phase) * 0.02;
        }

        // 3-Layer Snowfall
        for (let lIdx = 0; lIdx < snowLayers.length; lIdx++) {
          const layer = snowLayers[lIdx];
          const targetOp = snowEnabledRef.current ? layer.baseOpacity : 0;
          layer.mat.opacity = THREE.MathUtils.damp(layer.mat.opacity, targetOp, 3.2, delta);
          layer.points.visible = layer.mat.opacity > 0.01;
          if (!layer.points.visible) continue;

          const attr = layer.geo.attributes.position as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < layer.count; i++) {
            const i3 = i * 3;
            arr[i3] += (layer.vel[i3] + Math.sin(elapsed * 0.45 + i * 0.7) * 0.1) * delta;
            arr[i3 + 1] += layer.vel[i3 + 1] * delta;
            arr[i3 + 2] += layer.vel[i3 + 2] * delta;
            if (arr[i3 + 1] < 0.02) {
              arr[i3 + 1] = 15.8;
              arr[i3] = (((i * 73 + lIdx * 19) % 100) / 100 - 0.5) * layer.spreadX;
            }
          }
          attr.needsUpdate = true;
        }

        if (focusCameraActive) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.2, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.2, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.2, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 4.6, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 4.6, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 4.6, delta);

          _v3.copy(camera.position).sub(desiredCamPos);
          if (_v3.lengthSq() < 0.002) {
            focusCameraActive = false;
          }
        }

        controls.update();

        renderScene();

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', onResize);
        controls.removeEventListener('start', cancelCameraScript);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

        controls.dispose();
        clearSlips();
        scrollTexture.dispose();
        inkSkyTex.dispose();
        mistTex.dispose();
        pineTuftTex.dispose();
        softSpriteTex.dispose();
        snowSharpTex.dispose();
        snowBokehTex.dispose();
        envRT.dispose();

        skyDome.geometry.dispose();
        skyMat.dispose();
        groundMesh.geometry.dispose();
        groundMat.dispose();
        mistPlanes.forEach((mp) => {
          mp.mesh.geometry.dispose();
          (mp.mesh.material as THREE.Material).dispose();
        });
        barkMat.dispose();
        foliageGeo.dispose();
        foliageMat.dispose();
        dewGeo.dispose();
        dewMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
        ballGeo.dispose();
        matteGoldMat.dispose();
        mirrorGoldMat.dispose();
        frostedRedMat.dispose();
        firGreenBallMat.dispose();
        goldLeafMat.dispose();
        goldBudMat.dispose();
        darkJadeHatMat.dispose();
        lanternSilkMat.dispose();
        starGoldMat.dispose();
        starCoreMat.dispose();
        scrollPlaneGeo.dispose();
        scrollPlaneMat.dispose();
        ebonyMat.dispose();
        cordMat.dispose();
        slipGeo.dispose();
        slipBarGeo.dispose();
        slipWireGeo.dispose();
        snowLayers.forEach((l) => {
          l.geo.dispose();
          l.mat.dispose();
        });
        composer?.dispose();
        renderer.dispose();

        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        engineRef.current = null;
      };
    }, [gestureRef, onWebglError]);

    return (
      <div
        ref={mountRef}
        className="fixed inset-0 w-full h-full overflow-hidden select-none"
        aria-label="墨染 · 许愿松 3D 圣诞树交互舞台"
      />
    );
  },
);
