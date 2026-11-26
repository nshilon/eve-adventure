import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGPURenderer,
} from "three/webgpu";
import {
  buildAllRooms,
  type InteractiveMeta,
  type RoomHandles,
  type RoomId,
} from "./rooms.js";
import {
  createProceduralTextures,
  type ProceduralTextures,
} from "./textures.js";

export interface SceneWorldState {
  location: RoomId;
  hermitHasKey: boolean;
  potionInCottage: boolean;
  hoardInCellar: boolean;
  trapdoorLocked: boolean;
  potionDrunk: boolean;
}

export interface SceneSpeechState {
  activeSpeaker: string | null;
  isPlaying: boolean;
}

export interface HoverTooltip {
  x: number;
  y: number;
  meta: InteractiveMeta;
}

export interface AdventureSceneCallbacks {
  forceWebGL?: boolean;
  onBackendReady?: (backend: "WebGPU" | "WebGL2") => void;
  onHoverChange?: (tooltip: HoverTooltip | null) => void;
  onSelectObject?: (meta: InteractiveMeta) => void;
  onError?: (message: string) => void;
}

interface RoomAtmosphere {
  bg: Color;
  fogColor: Color;
  fogDensity: number;
  hemiSky: Color;
  hemiGround: Color;
  hemiIntensity: number;
  dirColor: Color;
  dirIntensity: number;
  dirPos: Vector3;
  cameraPos: Vector3;
  cameraTarget: Vector3;
  wispHome: Vector3;
}

const ROOM_ATMOSPHERE: Record<RoomId, RoomAtmosphere> = {
  clearing: {
    bg: new Color(0x0c1614),
    fogColor: new Color(0x0e1c19),
    fogDensity: 0.048,
    hemiSky: new Color(0x88b5aa),
    hemiGround: new Color(0x1f2d1f),
    hemiIntensity: 1.05,
    dirColor: new Color(0xc7e0f5),
    dirIntensity: 1.55,
    dirPos: new Vector3(-6, 10, 6),
    cameraPos: new Vector3(-0.6, 3.7, 7.6),
    cameraTarget: new Vector3(0.4, 1.15, -0.35),
    wispHome: new Vector3(1.5, 2.35, 0.7),
  },
  cottage: {
    bg: new Color(0x101214),
    fogColor: new Color(0x131618),
    fogDensity: 0.042,
    hemiSky: new Color(0x8ca8bd),
    hemiGround: new Color(0x2e2116),
    hemiIntensity: 0.9,
    dirColor: new Color(0xb5d3eb),
    dirIntensity: 1.25,
    dirPos: new Vector3(6, 7, 3),
    cameraPos: new Vector3(0.2, 3.6, 6.2),
    cameraTarget: new Vector3(0.3, 1.05, -0.55),
    wispHome: new Vector3(0.9, 2.55, -0.4),
  },
  cellar: {
    bg: new Color(0x090706),
    fogColor: new Color(0x110c08),
    fogDensity: 0.055,
    hemiSky: new Color(0x6e6050),
    hemiGround: new Color(0x21150c),
    hemiIntensity: 0.65,
    dirColor: new Color(0x9ec0de),
    dirIntensity: 0.75,
    dirPos: new Vector3(-2.2, 6, 1.5),
    cameraPos: new Vector3(-0.3, 3.15, 5.5),
    cameraTarget: new Vector3(0.15, 1.05, -0.7),
    wispHome: new Vector3(0.1, 2.3, -0.8),
  },
};

export class AdventureScene {
  private container: HTMLElement;
  private callbacks: AdventureSceneCallbacks;
  private renderer: WebGPURenderer | null = null;
  private scene: Scene;
  private camera: PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private textures: ProceduralTextures;
  private rooms: RoomHandles;
  private hemiLight: HemisphereLight;
  private dirLight: DirectionalLight;
  private fog: FogExp2;
  private raycaster = new Raycaster();
  private pointer = new Vector2(-99, -99);
  private pointerDownPos = new Vector2();
  private hoveredMeta: InteractiveMeta | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  private worldState: SceneWorldState = {
    location: "clearing",
    hermitHasKey: true,
    potionInCottage: true,
    hoardInCellar: true,
    trapdoorLocked: true,
    potionDrunk: false,
  };
  private speechState: SceneSpeechState = {
    activeSpeaker: null,
    isPlaying: false,
  };

  private targetCameraPos = ROOM_ATMOSPHERE.clearing.cameraPos.clone();
  private targetLookAt = ROOM_ATMOSPHERE.clearing.cameraTarget.clone();
  private transitionProgress = 1;
  private animationsEnabled = true;
  private trapdoorAngle = 0;
  private elapsed = 0;
  private lastTime = performance.now();
  private tempMatrix = new Matrix4();
  private tempPos = new Vector3();
  private tempQuat = new Quaternion();
  private tempScale = new Vector3();

  constructor(container: HTMLElement, callbacks: AdventureSceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new Scene();
    const initial = ROOM_ATMOSPHERE.clearing;
    this.scene.background = initial.bg.clone();
    this.fog = new FogExp2(initial.fogColor.getHex(), initial.fogDensity);
    this.scene.fog = this.fog;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    this.camera = new PerspectiveCamera(46, width / height, 0.1, 80);
    this.camera.position.copy(initial.cameraPos);

    this.hemiLight = new HemisphereLight(
      initial.hemiSky,
      initial.hemiGround,
      initial.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.dirLight = new DirectionalLight(
      initial.dirColor,
      initial.dirIntensity,
    );
    this.dirLight.position.copy(initial.dirPos);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 30;
    this.dirLight.shadow.camera.left = -9;
    this.dirLight.shadow.camera.right = 9;
    this.dirLight.shadow.camera.top = 9;
    this.dirLight.shadow.camera.bottom = -9;
    this.scene.add(this.dirLight);

    this.textures = createProceduralTextures();
    this.rooms = buildAllRooms(this.textures);
    this.scene.add(
      this.rooms.narratorWisp.group,
      this.rooms.clearing.group,
      this.rooms.cottage.group,
      this.rooms.cellar.group,
    );
    this.applyVisibility();

    void this.initRenderer();
  }

  private async initRenderer(): Promise<void> {
    try {
      const renderer = new WebGPURenderer({
        antialias: true,
        powerPreference: "high-performance",
        forceWebGL: this.callbacks.forceWebGL === true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(
        Math.max(this.container.clientWidth, 320),
        Math.max(this.container.clientHeight, 240),
      );
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;

      await renderer.init();

      if (this.disposed) {
        renderer.dispose();
        return;
      }

      this.renderer = renderer;
      renderer.domElement.className = "adventure-canvas";
      this.container.innerHTML = "";
      this.container.appendChild(renderer.domElement);

      const isWebGPU = Boolean(
        (renderer.backend as { isWebGPUBackend?: boolean })?.isWebGPUBackend,
      );
      this.callbacks.onBackendReady?.(isWebGPU ? "WebGPU" : "WebGL2");

      const controls = new OrbitControls(this.camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.enablePan = false;
      controls.minDistance = 2.8;
      controls.maxDistance = 12.5;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.minPolarAngle = 0.25;
      controls.target.copy(
        ROOM_ATMOSPHERE[this.worldState.location].cameraTarget,
      );
      controls.update();
      this.controls = controls;

      controls.addEventListener("start", () => {
        this.transitionProgress = 1;
      });

      this.bindEvents(renderer.domElement);
      this.lastTime = performance.now();
      renderer.setAnimationLoop(this.animate);
    } catch (error) {
      if (this.disposed) return;
      const message =
        error instanceof Error
          ? error.message
          : "Unable to initialize WebGPU / WebGL2 renderer.";
      this.callbacks.onError?.(message);
    }
  }

  private bindEvents(domElement: HTMLCanvasElement): void {
    domElement.addEventListener("pointermove", this.handlePointerMove);
    domElement.addEventListener("pointerdown", this.handlePointerDown);
    domElement.addEventListener("pointerup", this.handlePointerUp);
    domElement.addEventListener("pointerleave", this.handlePointerLeave);

    this.resizeObserver = new ResizeObserver(() => {
      if (!this.renderer || this.disposed) return;
      const w = Math.max(this.container.clientWidth, 1);
      const h = Math.max(this.container.clientHeight, 1);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this.resizeObserver.observe(this.container);
  }

  private handlePointerMove = (event: PointerEvent): void => {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    const hit = this.pickInteractive();
    this.hoveredMeta = hit;
    this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    if (hit) {
      this.callbacks.onHoverChange?.({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        meta: hit,
      });
    } else {
      this.callbacks.onHoverChange?.(null);
    }
  };

  private handlePointerDown = (event: PointerEvent): void => {
    this.pointerDownPos.set(event.clientX, event.clientY);
  };

  private handlePointerUp = (event: PointerEvent): void => {
    const dist = Math.hypot(
      event.clientX - this.pointerDownPos.x,
      event.clientY - this.pointerDownPos.y,
    );
    if (dist > 6) return;
    const hit = this.pickInteractive();
    if (hit) {
      this.callbacks.onSelectObject?.(hit);
    }
  };

  private handlePointerLeave = (): void => {
    this.hoveredMeta = null;
    this.callbacks.onHoverChange?.(null);
  };

  private pickInteractive(): InteractiveMeta | null {
    const activeTargets = this.rooms.interactives.filter((obj) => {
      const meta = obj.userData.interactive as InteractiveMeta | undefined;
      if (!meta || meta.room !== this.worldState.location) return false;
      if (!obj.visible) return false;
      let current = obj.parent;
      while (current) {
        if (!current.visible) return false;
        current = current.parent;
      }
      return true;
    });

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(activeTargets, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.interactive as InteractiveMeta) ?? null;
  }

  public syncWorldState(next: SceneWorldState): void {
    const roomChanged = next.location !== this.worldState.location;
    this.worldState = { ...next };

    this.applyVisibility();

    const trapdoorMeta = this.rooms.cottage.trapdoorInteractMesh.userData
      .interactive as InteractiveMeta;
    if (next.trapdoorLocked) {
      trapdoorMeta.label = "Trapdoor (Locked)";
      trapdoorMeta.subtitle = "Click to unlock with the rusty key";
      trapdoorMeta.command = "unlock trapdoor";
      trapdoorMeta.accent = "#f09d4c";
    } else {
      trapdoorMeta.label = "Open Trapdoor (Down)";
      trapdoorMeta.subtitle = "Click to descend into the cellar";
      trapdoorMeta.command = "go down";
      trapdoorMeta.accent = "#5fb88a";
    }

    if (roomChanged) {
      this.focusRoomCamera(next.location);
    }
  }

  public syncSpeechState(next: SceneSpeechState): void {
    this.speechState = { ...next };
  }

  public setAnimationsEnabled(enabled: boolean): void {
    this.animationsEnabled = enabled;
  }

  public resetCamera(): void {
    this.focusRoomCamera(this.worldState.location);
  }

  private focusRoomCamera(room: RoomId): void {
    const atmo = ROOM_ATMOSPHERE[room];
    this.targetCameraPos.copy(atmo.cameraPos);
    this.targetLookAt.copy(atmo.cameraTarget);
    this.transitionProgress = 0;

    this.scene.background = atmo.bg.clone();
    this.fog.color.copy(atmo.fogColor);
    this.fog.density = atmo.fogDensity;
    this.hemiLight.color.copy(atmo.hemiSky);
    this.hemiLight.groundColor.copy(atmo.hemiGround);
    this.hemiLight.intensity = atmo.hemiIntensity;
    this.dirLight.color.copy(atmo.dirColor);
    this.dirLight.intensity = atmo.dirIntensity;
    this.dirLight.position.copy(atmo.dirPos);
  }

  private applyVisibility(): void {
    const loc = this.worldState.location;
    this.rooms.clearing.group.visible = loc === "clearing";
    this.rooms.cottage.group.visible = loc === "cottage";
    this.rooms.cellar.group.visible = loc === "cellar";

    this.rooms.clearing.hermitKeyGroup.visible = this.worldState.hermitHasKey;
    this.rooms.cottage.potionGroup.visible = this.worldState.potionInCottage;
    this.rooms.cottage.trapdoorPadlock.visible = this.worldState.trapdoorLocked;
    this.rooms.cellar.hoardGroup.visible = this.worldState.hoardInCellar;
  }

  private animate = (): void => {
    if (!this.renderer || this.disposed) return;

    const now = performance.now();
    const rawDt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    const dt = this.animationsEnabled ? rawDt : 0;
    this.elapsed += dt;
    const t = this.elapsed;

    // Smooth camera transition when entering a room or resetting camera
    if (this.transitionProgress < 1 && this.controls) {
      this.transitionProgress = Math.min(
        1,
        this.transitionProgress + rawDt * 2.2,
      );
      const ease = 1 - (1 - this.transitionProgress) ** 3;
      this.camera.position.lerp(this.targetCameraPos, ease * 0.18 + 0.04);
      this.controls.target.lerp(this.targetLookAt, ease * 0.18 + 0.04);
    }

    if (!this.animationsEnabled) {
      this.trapdoorAngle = this.worldState.trapdoorLocked ? 0 : -Math.PI * 0.58;
      this.rooms.cottage.trapdoorPivot.rotation.x = this.trapdoorAngle;
      this.controls?.update();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Animate Dungeon Master Spirit Wisp (flares & spins faster when Master Aldric narrates)
    const dmSpeaking =
      this.speechState.isPlaying &&
      (this.speechState.activeSpeaker === "narrator" ||
        this.speechState.activeSpeaker === "Dungeon Master");
    const wisp = this.rooms.narratorWisp;
    const wispHome = ROOM_ATMOSPHERE[this.worldState.location].wispHome;
    const targetWispX = wispHome.x + Math.sin(t * 0.85) * 0.42;
    const targetWispY = wispHome.y + Math.sin(t * 1.7) * 0.18;
    const targetWispZ = wispHome.z + Math.cos(t * 0.72) * 0.34;
    wisp.group.position.lerp(
      this.tempPos.set(targetWispX, targetWispY, targetWispZ),
      Math.min(1, dt * 4),
    );
    const spinSpeed = dmSpeaking ? 3.4 : 0.9;
    wisp.core.rotation.y += dt * spinSpeed;
    wisp.core.rotation.x += dt * spinSpeed * 0.6;
    wisp.ringA.rotation.z += dt * (dmSpeaking ? 4.2 : 1.1);
    wisp.ringA.rotation.x = Math.sin(t * 1.4) * 0.6;
    wisp.ringB.rotation.y -= dt * (dmSpeaking ? 3.8 : 0.9);
    const wispPulse = dmSpeaking ? 1.25 + Math.sin(t * 9.5) * 0.22 : 1.0;
    wisp.core.scale.setScalar(wispPulse);
    wisp.light.intensity = dmSpeaking
      ? 4.6 + Math.sin(t * 10) * 1.1
      : 2.0 + Math.sin(t * 2.2) * 0.3;

    // Subtle potion warmth glow if the player drank the unlabeled potion
    if (this.worldState.potionDrunk) {
      this.hemiLight.intensity =
        ROOM_ATMOSPHERE[this.worldState.location].hemiIntensity +
        0.24 +
        Math.sin(t * 2.4) * 0.08;
    }

    // ------------------------------------------------------------------
    // Room 1: A Mossy Clearing — Hermit, birch wind, mist, smoke, fireflies
    // ------------------------------------------------------------------
    if (this.worldState.location === "clearing") {
      const c = this.rooms.clearing;
      const hermitSpeaking =
        this.speechState.isPlaying &&
        (this.speechState.activeSpeaker === "hermit" ||
          this.speechState.activeSpeaker === "The Hermit");
      const hoverHermit = this.hoveredMeta?.id === "hermit";

      // Breathing torso & cloak rise
      const breath = Math.sin(t * 1.85);
      c.hermitBody.scale.set(
        1 + breath * 0.018,
        1 + breath * 0.014,
        1 + breath * 0.018,
      );

      // Articulated head: turns toward player/cottage, nods emphatically while speaking
      const idleLook = Math.sin(t * 0.55) * 0.26;
      const targetHeadY = hermitSpeaking || hoverHermit ? 0.14 : idleLook;
      c.hermitHeadGroup.rotation.y +=
        (targetHeadY - c.hermitHeadGroup.rotation.y) * Math.min(1, dt * 4.5);
      c.hermitHeadGroup.rotation.x = hermitSpeaking
        ? Math.sin(t * 6.8) * 0.09
        : Math.sin(t * 1.1) * 0.03;

      // Natural eye blink every ~4.2 seconds
      const blinkPhase = t % 4.2;
      const eyeOpen =
        blinkPhase > 4.04 ? Math.abs((blinkPhase - 4.12) / 0.08) : 1;
      c.hermitEyesGroup.scale.y = Math.max(0.08, Math.min(1, eyeOpen));

      // Beard bob when speaking
      c.hermitBeard.position.y =
        -0.12 - (hermitSpeaking ? Math.abs(Math.sin(t * 11.5)) * 0.035 : 0);

      // Staff gestures slightly when speaking or hovered
      const staffRaise = hermitSpeaking
        ? 0.08 + Math.sin(t * 4.2) * 0.045
        : hoverHermit
          ? 0.05
          : Math.sin(t * 1.4) * 0.015;
      c.hermitStaffGroup.position.y = 0.95 + staffRaise;
      c.hermitStaffGroup.rotation.x = hermitSpeaking
        ? -0.06 + Math.sin(t * 3.4) * 0.06
        : Math.sin(t * 0.9) * 0.025;

      // Pendulum lantern swing & warm firelight flicker
      c.hermitLanternPivot.rotation.z =
        Math.sin(t * 2.2) * (hermitSpeaking ? 0.22 : 0.1);
      c.hermitLanternPivot.rotation.x = Math.cos(t * 1.7) * 0.07;
      c.hermitLanternLight.intensity =
        (hermitSpeaking ? 7.0 : hoverHermit ? 5.6 : 4.4) +
        Math.sin(t * 8.4) * 0.45;

      // Moth circling the hermit's lantern
      c.lanternMoth.position.set(
        0.52 + Math.cos(t * 3.6) * 0.26,
        1.58 + Math.sin(t * 5.2) * 0.14,
        0.24 + Math.sin(t * 3.6) * 0.24,
      );
      c.lanternMoth.rotation.y = t * 6;

      // Belt key jingle
      if (c.hermitKeyGroup.visible) {
        c.hermitKeyGroup.rotation.z =
          Math.sin(t * 2.8) * (hermitSpeaking ? 0.26 : 0.12);
      }

      // Dual audio-reactive rune rings beneath the hermit
      const ringScale = hermitSpeaking
        ? 1.06 + Math.sin(t * 7.2) * 0.18
        : hoverHermit
          ? 1.12
          : 1.0;
      c.hermitSpeakRing.scale.set(ringScale, ringScale, 1);
      (c.hermitSpeakRing.material as { opacity: number }).opacity =
        hermitSpeaking ? 0.65 : hoverHermit ? 0.42 : 0.18;

      const innerPulse = 0.9 + ((t * 1.6) % 1) * 0.65;
      c.hermitSpeakRingInner.scale.set(innerPulse, innerPulse, 1);
      (c.hermitSpeakRingInner.material as { opacity: number }).opacity =
        hermitSpeaking ? (1 - ((t * 1.6) % 1)) * 0.55 : 0;

      // Birch trees flexing in the breeze + layered canopy sway
      for (const tree of c.treeGroups) {
        tree.group.rotation.x =
          tree.baseLean + Math.sin(t * 0.7 + tree.phase) * 0.018;
      }
      for (let i = 0; i < c.canopyGroups.length; i++) {
        c.canopyGroups[i].rotation.z = Math.sin(t * 1.05 + i * 0.8) * 0.055;
        c.canopyGroups[i].rotation.y = Math.cos(t * 0.6 + i * 0.5) * 0.04;
      }

      // Ground mist slowly rotating over the damp stones
      for (let i = 0; i < c.mistRings.length; i++) {
        c.mistRings[i].rotation.z = t * (i % 2 === 0 ? 0.08 : -0.06);
      }

      // Chimney wisps curling upward from the eastern cottage
      for (const puff of c.chimneySmoke) {
        const cycle = (t * 0.26 + puff.phase) % 1;
        puff.mesh.position.set(
          0.7 + Math.sin(cycle * Math.PI * 2 + puff.phase) * 0.28,
          4.55 + cycle * 1.85,
          -1.2 + cycle * 0.35,
        );
        const s = 0.6 + cycle * 1.35;
        puff.mesh.scale.setScalar(s);
        (puff.mesh.material as { opacity: number }).opacity =
          Math.sin(cycle * Math.PI) * 0.16;
      }

      // Flickering cottage porch lantern
      c.porchLight.intensity = 2.6 + Math.sin(t * 6.5) * 0.4;

      // Fireflies dancing & pulsing scale
      for (let i = 0; i < c.fireflySeeds.length; i++) {
        const seed = c.fireflySeeds[i];
        const x =
          seed.base.x + Math.sin(t * seed.speed + seed.phase) * seed.amp;
        const y =
          seed.base.y + Math.cos(t * seed.speed * 1.3 + seed.phase) * 0.22;
        const z =
          seed.base.z + Math.cos(t * seed.speed * 0.85 + seed.phase) * seed.amp;
        const pulse = 0.6 + (Math.sin(t * 3.4 + seed.phase) * 0.5 + 0.5) * 0.85;
        this.tempPos.set(x, y, z);
        this.tempScale.setScalar(pulse);
        this.tempMatrix.compose(this.tempPos, this.tempQuat, this.tempScale);
        c.fireflies.setMatrixAt(i, this.tempMatrix);
      }
      c.fireflies.instanceMatrix.needsUpdate = true;
    }

    // ------------------------------------------------------------------
    // Room 2: The Abandoned Cottage — Potion, trapdoor, lantern, dust
    // ------------------------------------------------------------------
    if (this.worldState.location === "cottage") {
      const cot = this.rooms.cottage;

      // Swaying hanging ceiling lantern in a gentle draft
      cot.hangingLanternPivot.rotation.z = Math.sin(t * 1.35) * 0.085;
      cot.hangingLanternPivot.rotation.x = Math.cos(t * 1.05) * 0.05;

      // Subtle shimmer on moonlight shaft
      (cot.lightShaft.material as { opacity: number }).opacity =
        0.068 + Math.sin(t * 0.9) * 0.014;

      // Floating glowing potion + orbiting magical sparks
      if (cot.potionGroup.visible) {
        const hoverPotion = this.hoveredMeta?.id === "potion";
        cot.potionGroup.position.y = 1.02 + Math.sin(t * 2.8) * 0.04;
        cot.potionGroup.rotation.y = t * 0.85;
        cot.potionLight.intensity =
          (hoverPotion ? 5.6 : 3.4) + Math.sin(t * 4.8) * 0.5;

        for (const orb of cot.potionOrbs) {
          const cycle = (t * 0.55 + orb.phase) % 1;
          const angle = t * 2.4 + orb.phase * 2;
          orb.mesh.position.set(
            Math.cos(angle) * (0.24 + cycle * 0.12),
            0.18 + cycle * 0.58,
            Math.sin(angle) * (0.24 + cycle * 0.12),
          );
          orb.mesh.scale.setScalar(Math.sin(cycle * Math.PI));
        }
      }

      // Padlock subtle rattle when hovered while locked
      if (cot.trapdoorPadlock.visible) {
        const hoverTrap = this.hoveredMeta?.id === "trapdoor";
        cot.trapdoorPadlock.rotation.z = hoverTrap
          ? Math.sin(t * 24) * 0.14
          : Math.sin(t * 1.6) * 0.02;
      }

      // Smoothly swing trapdoor open once unlocked
      const targetTrapAngle = this.worldState.trapdoorLocked
        ? 0
        : -Math.PI * 0.58;
      this.trapdoorAngle +=
        (targetTrapAngle - this.trapdoorAngle) * Math.min(1, dt * 4.5);
      cot.trapdoorPivot.rotation.x = this.trapdoorAngle;

      // Floating dust motes drifting through the room
      for (let i = 0; i < cot.dustSeeds.length; i++) {
        const seed = cot.dustSeeds[i];
        const x = seed.base.x + Math.sin(t * seed.speed + seed.phase) * 0.18;
        const y =
          seed.base.y + Math.sin(t * seed.speed * 0.75 + seed.phase) * 0.22;
        const z =
          seed.base.z + Math.cos(t * seed.speed * 0.85 + seed.phase) * 0.18;
        this.tempMatrix.makeTranslation(x, y, z);
        cot.dustMotes.setMatrixAt(i, this.tempMatrix);
      }
      cot.dustMotes.instanceMatrix.needsUpdate = true;
    }

    // ------------------------------------------------------------------
    // Room 3: The Cellar — Torches, embers, water drop, coin hoard glint
    // ------------------------------------------------------------------
    if (this.worldState.location === "cellar") {
      const cel = this.rooms.cellar;

      for (let i = 0; i < cel.torchLights.length; i++) {
        const flicker =
          Math.sin(t * 11.5 + i * 2.1) * 0.72 + Math.cos(t * 17.3 + i) * 0.38;
        cel.torchLights[i].intensity = 7.6 + flicker;
        const flameScaleY = 1 + flicker * 0.14;
        const flameLean = Math.sin(t * 13 + i * 1.7) * 0.12;
        cel.torchFlames[i].scale.set(1 - flicker * 0.05, flameScaleY, 1);
        cel.torchFlames[i].rotation.z = flameLean;
        cel.torchInnerFlames[i].scale.set(1, 0.9 + flicker * 0.18, 1);
      }

      // Rising torch embers
      for (let i = 0; i < cel.emberSeeds.length; i++) {
        const seed = cel.emberSeeds[i];
        const cycle = (t * seed.speed + seed.phase) % 1;
        const x =
          seed.origin.x + Math.sin(cycle * 6 + seed.phase) * seed.spread;
        const y = seed.origin.y + cycle * 1.25;
        const z =
          seed.origin.z + Math.cos(cycle * 5 + seed.phase) * seed.spread;
        this.tempPos.set(x, y, z);
        this.tempScale.setScalar(Math.max(0.05, 1 - cycle));
        this.tempMatrix.compose(this.tempPos, this.tempQuat, this.tempScale);
        cel.torchEmbers.setMatrixAt(i, this.tempMatrix);
      }
      cel.torchEmbers.instanceMatrix.needsUpdate = true;

      // Periodic damp cellar ceiling drip & floor ripple
      const dropCycle = (t * 0.45) % 1;
      if (dropCycle < 0.42) {
        const fallT = dropCycle / 0.42;
        cel.waterDrop.visible = true;
        cel.waterDrop.position.y = 3.85 - fallT * fallT * 3.8;
        cel.waterRipple.visible = false;
      } else {
        const ripT = (dropCycle - 0.42) / 0.58;
        cel.waterDrop.visible = false;
        cel.waterRipple.visible = true;
        cel.waterRipple.scale.setScalar(0.5 + ripT * 3.4);
        (cel.waterRipple.material as { opacity: number }).opacity =
          (1 - ripT) * 0.45;
      }

      if (cel.hoardGroup.visible) {
        const hoverHoard = this.hoveredMeta?.id === "hoard";
        cel.hoardLight.intensity =
          (hoverHoard ? 6.5 : 4.2) + Math.sin(t * 3.9) * 0.65;
      }

      for (let i = 0; i < cel.sparkleSeeds.length; i++) {
        const seed = cel.sparkleSeeds[i];
        const x = seed.base.x + Math.sin(t * seed.speed + seed.phase) * 0.14;
        const y = seed.base.y + Math.cos(t * seed.speed + seed.phase) * 0.18;
        const z =
          seed.base.z + Math.sin(t * seed.speed * 0.6 + seed.phase) * 0.14;
        const pulse = 0.45 + (Math.sin(t * 4.2 + seed.phase) * 0.5 + 0.5) * 0.9;
        this.tempPos.set(x, y, z);
        this.tempScale.setScalar(pulse);
        this.tempMatrix.compose(this.tempPos, this.tempQuat, this.tempScale);
        cel.sparkles.setMatrixAt(i, this.tempMatrix);
      }
      cel.sparkles.instanceMatrix.needsUpdate = true;
    }

    this.controls?.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener("pointermove", this.handlePointerMove);
      dom.removeEventListener("pointerdown", this.handlePointerDown);
      dom.removeEventListener("pointerup", this.handlePointerUp);
      dom.removeEventListener("pointerleave", this.handlePointerLeave);
      this.renderer.setAnimationLoop(null);
      this.controls?.dispose();
      this.renderer.dispose();
      dom.remove();
      this.renderer = null;
    }

    this.textures.dispose();
  }
}
