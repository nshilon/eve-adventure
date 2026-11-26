import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three/webgpu";
import type { ProceduralTextures } from "./textures.js";

export type RoomId = "clearing" | "cottage" | "cellar";

export interface InteractiveMeta {
  id: string;
  room: RoomId;
  label: string;
  subtitle: string;
  command: string;
  accent: string;
}

export interface RoomHandles {
  narratorWisp: {
    group: Group;
    core: Mesh;
    ringA: Mesh;
    ringB: Mesh;
    light: PointLight;
  };
  clearing: {
    group: Group;
    hermitGroup: Group;
    hermitBody: Mesh;
    hermitHeadGroup: Group;
    hermitEyesGroup: Group;
    hermitBeard: Mesh;
    hermitStaffGroup: Group;
    hermitLanternPivot: Group;
    hermitLanternLight: PointLight;
    hermitKeyGroup: Group;
    hermitSpeakRing: Mesh;
    hermitSpeakRingInner: Mesh;
    lanternMoth: Mesh;
    treeGroups: Array<{ group: Group; baseLean: number; phase: number }>;
    canopyGroups: Group[];
    mistRings: Mesh[];
    chimneySmoke: Array<{ mesh: Mesh; phase: number }>;
    porchLight: PointLight;
    fireflies: InstancedMesh;
    fireflySeeds: Array<{
      base: Vector3;
      speed: number;
      phase: number;
      amp: number;
    }>;
  };
  cottage: {
    group: Group;
    potionGroup: Group;
    potionLight: PointLight;
    potionOrbs: Array<{ mesh: Mesh; phase: number }>;
    trapdoorPivot: Group;
    trapdoorPadlock: Group;
    trapdoorInteractMesh: Mesh;
    hangingLanternPivot: Group;
    lightShaft: Mesh;
    dustMotes: InstancedMesh;
    dustSeeds: Array<{ base: Vector3; speed: number; phase: number }>;
  };
  cellar: {
    group: Group;
    hoardGroup: Group;
    hoardLight: PointLight;
    torchLights: PointLight[];
    torchFlames: Mesh[];
    torchInnerFlames: Mesh[];
    torchEmbers: InstancedMesh;
    emberSeeds: Array<{
      origin: Vector3;
      speed: number;
      phase: number;
      spread: number;
    }>;
    waterDrop: Mesh;
    waterRipple: Mesh;
    sparkles: InstancedMesh;
    sparkleSeeds: Array<{ base: Vector3; speed: number; phase: number }>;
  };
  interactives: Object3D[];
}

function tagInteractive(
  obj: Object3D,
  meta: InteractiveMeta,
  registry: Object3D[],
): void {
  obj.userData.interactive = meta;
  registry.push(obj);
}

/**
 * Floating Dungeon Master Spirit Wisp — accompanies the player across rooms
 * and flares with orbiting runic rings whenever Master Aldric narrates.
 */
function buildNarratorWisp() {
  const group = new Group();
  group.name = "narrator-wisp";
  group.position.set(1.6, 2.55, 0.8);

  const core = new Mesh(
    new OctahedronGeometry(0.11, 1),
    new MeshStandardMaterial({
      color: 0xffdf8e,
      emissive: 0xe0b25c,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    }),
  );

  const ringMat = new MeshBasicMaterial({
    color: 0xe0b25c,
    transparent: true,
    opacity: 0.55,
  });
  const ringA = new Mesh(new TorusGeometry(0.22, 0.012, 8, 28), ringMat);
  const ringB = new Mesh(new TorusGeometry(0.29, 0.01, 8, 28), ringMat.clone());
  ringB.rotation.x = Math.PI / 2;

  const light = new PointLight(0xf3c66c, 2.2, 5.5, 1.8);
  group.add(core, ringA, ringB, light);

  return { group, core, ringA, ringB, light };
}

/**
 * Room 1: A Mossy Clearing
 * "Birch trees lean over a ring of damp stones. A cottage sits to the east."
 */
function buildClearing(textures: ProceduralTextures, interactives: Object3D[]) {
  const group = new Group();
  group.name = "room-clearing";

  // Mossy ground disk
  const groundMat = new MeshStandardMaterial({
    map: textures.mossGround,
    roughness: 0.92,
    metalness: 0.04,
  });
  const ground = new Mesh(new CircleGeometry(14, 48), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle dirt stepping stones leading east toward the cottage
  const stoneMat = new MeshStandardMaterial({
    map: textures.mossyStone,
    roughness: 0.58,
    metalness: 0.08,
  });
  for (let i = 0; i < 5; i++) {
    const paver = new Mesh(new CylinderGeometry(0.42, 0.48, 0.09, 7), stoneMat);
    paver.position.set(1.8 + i * 0.95, 0.03, i % 2 === 0 ? -0.18 : 0.16);
    paver.rotation.y = i * 0.9;
    paver.receiveShadow = true;
    group.add(paver);
  }

  // Ring of damp mossy stones around the center
  const dampStoneMat = new MeshStandardMaterial({
    map: textures.mossyStone,
    color: 0x8ea095,
    roughness: 0.42,
    metalness: 0.12,
  });
  const ringRadius = 2.35;
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + 0.15;
    if (Math.abs(Math.sin(angle)) < 0.25 && Math.cos(angle) > 0.7) continue;
    const height = 0.65 + ((i * 37) % 10) * 0.07;
    const stone = new Mesh(new DodecahedronGeometry(0.46, 1), dampStoneMat);
    stone.scale.set(0.85, height * 1.15, 0.72);
    stone.position.set(
      Math.cos(angle) * ringRadius,
      height * 0.42,
      Math.sin(angle) * ringRadius,
    );
    stone.rotation.set(
      (i % 3) * 0.12 - 0.1,
      angle + 0.4,
      ((i % 2) - 0.5) * 0.16,
    );
    stone.castShadow = true;
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Central mossy altar stone
  const centerStone = new Mesh(
    new CylinderGeometry(0.95, 1.12, 0.24, 10),
    dampStoneMat,
  );
  centerStone.position.set(0, 0.12, 0);
  centerStone.receiveShadow = true;
  centerStone.castShadow = true;
  group.add(centerStone);

  // Swirling ground mist rings over the mossy stones
  const mistRings: Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const mist = new Mesh(
      new RingGeometry(1.1 + i * 0.85, 1.9 + i * 0.95, 32),
      new MeshBasicMaterial({
        color: 0x7aa899,
        transparent: true,
        opacity: 0.065 - i * 0.015,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    mist.rotation.x = -Math.PI / 2;
    mist.position.y = 0.08 + i * 0.05;
    mistRings.push(mist);
    group.add(mist);
  }

  // Leaning birch trees encircling the clearing
  const barkMat = new MeshStandardMaterial({
    map: textures.birchBark,
    roughness: 0.82,
    metalness: 0.02,
  });
  const leafMatA = new MeshStandardMaterial({
    color: 0x3b6e49,
    roughness: 0.85,
    flatShading: true,
  });
  const leafMatB = new MeshStandardMaterial({
    color: 0x578c56,
    roughness: 0.85,
    flatShading: true,
  });
  const treeGroups: Array<{ group: Group; baseLean: number; phase: number }> =
    [];
  const canopyGroups: Group[] = [];

  const treeCoords: Array<[number, number, number, number]> = [
    [-4.8, -3.4, 5.4, 0.18],
    [-5.6, 0.5, 5.9, 0.21],
    [-4.3, 4.1, 5.1, 0.16],
    [-1.4, -5.2, 5.6, 0.19],
    [1.8, -4.9, 5.2, 0.15],
    [-0.9, 5.3, 5.7, 0.2],
    [2.5, 4.8, 5.3, 0.17],
    [5.8, -4.4, 5.8, 0.14],
    [6.1, 4.3, 5.5, 0.15],
  ];

  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz, height, lean] = treeCoords[i];
    const tree = new Group();
    tree.position.set(tx, 0, tz);
    tree.rotation.y = Math.atan2(-tx, -tz);
    tree.rotation.x = lean;

    const trunk = new Mesh(
      new CylinderGeometry(0.11, 0.22, height, 8),
      barkMat,
    );
    trunk.position.y = height / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const branch = new Mesh(
      new CylinderGeometry(0.04, 0.08, height * 0.38, 6),
      barkMat,
    );
    branch.position.set(0.32, height * 0.68, 0.15);
    branch.rotation.z = -0.58;
    branch.castShadow = true;
    tree.add(branch);

    const canopy = new Group();
    canopy.position.set(0, height * 0.88, 0);
    const mainCrown = new Mesh(
      new DodecahedronGeometry(1.15 + (i % 3) * 0.18, 1),
      i % 2 === 0 ? leafMatA : leafMatB,
    );
    mainCrown.scale.set(1.2, 0.85, 1.1);
    mainCrown.castShadow = true;
    canopy.add(mainCrown);

    const sideCrown = new Mesh(new DodecahedronGeometry(0.75, 1), leafMatB);
    sideCrown.position.set(0.72, -0.32, 0.25);
    sideCrown.castShadow = true;
    canopy.add(sideCrown);

    canopyGroups.push(canopy);
    treeGroups.push({ group: tree, baseLean: lean, phase: i * 0.9 });
    tree.add(canopy);
    group.add(tree);
  }

  // The Hermit (articulated head, eyes, beard, staff arm, swinging lantern, and key)
  const hermitGroup = new Group();
  hermitGroup.position.set(-1.35, 0, -1.15);
  hermitGroup.rotation.y = 0.68;

  const cloakMat = new MeshStandardMaterial({
    color: 0x2d4034,
    roughness: 0.9,
  });
  const trimMat = new MeshStandardMaterial({
    color: 0x4c3c2b,
    roughness: 0.85,
  });
  const beardMat = new MeshStandardMaterial({
    color: 0xbcb8ad,
    roughness: 0.88,
  });

  const hermitBody = new Mesh(new ConeGeometry(0.46, 1.48, 10), cloakMat);
  hermitBody.position.y = 0.74;
  hermitBody.castShadow = true;
  hermitGroup.add(hermitBody);

  const mantle = new Mesh(new CylinderGeometry(0.32, 0.44, 0.34, 10), trimMat);
  mantle.position.y = 1.18;
  mantle.castShadow = true;
  hermitGroup.add(mantle);

  // Articulated Head Group (turns, nods, blinks, speaks)
  const hermitHeadGroup = new Group();
  hermitHeadGroup.position.set(0, 1.44, 0);

  const head = new Mesh(
    new SphereGeometry(0.2, 12, 12),
    new MeshStandardMaterial({ color: 0x1a1c1a, roughness: 0.95 }),
  );
  head.position.set(0, 0.04, 0.04);
  hermitHeadGroup.add(head);

  const hood = new Mesh(new ConeGeometry(0.3, 0.48, 10), cloakMat);
  hood.position.set(0, 0.18, -0.04);
  hood.rotation.x = -0.22;
  hood.castShadow = true;
  hermitHeadGroup.add(hood);

  // Blinkable wary eyes group
  const hermitEyesGroup = new Group();
  hermitEyesGroup.position.set(0, 0.05, 0.21);
  const eyeMat = new MeshBasicMaterial({ color: 0xd9f5c8 });
  const leftEye = new Mesh(new SphereGeometry(0.026, 6, 6), eyeMat);
  leftEye.position.x = -0.065;
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.065;
  hermitEyesGroup.add(leftEye, rightEye);
  hermitHeadGroup.add(hermitEyesGroup);

  // Animated beard (bobs slightly while Old Mortlake speaks)
  const hermitBeard = new Mesh(new ConeGeometry(0.14, 0.32, 7), beardMat);
  hermitBeard.position.set(0, -0.12, 0.16);
  hermitBeard.rotation.x = Math.PI;
  hermitHeadGroup.add(hermitBeard);
  hermitGroup.add(hermitHeadGroup);

  // Articulated staff & pendulum lantern
  const hermitStaffGroup = new Group();
  hermitStaffGroup.position.set(0.42, 0.95, 0.15);

  const staff = new Mesh(
    new CylinderGeometry(0.032, 0.042, 1.9, 7),
    new MeshStandardMaterial({ color: 0x4c3623, roughness: 0.9 }),
  );
  staff.rotation.z = -0.06;
  staff.castShadow = true;
  hermitStaffGroup.add(staff);

  const hermitLanternPivot = new Group();
  hermitLanternPivot.position.set(0.08, 0.82, 0.07);

  const lanternHook = new Mesh(
    new CylinderGeometry(0.012, 0.012, 0.16, 5),
    new MeshStandardMaterial({ color: 0x2f2f30, metalness: 0.7 }),
  );
  lanternHook.position.y = -0.08;
  const lanternGlass = new Mesh(
    new OctahedronGeometry(0.11, 0),
    new MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xf4a942,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  lanternGlass.position.y = -0.2;

  const hermitLanternLight = new PointLight(0xffb85c, 4.5, 7.5, 1.6);
  hermitLanternLight.position.y = -0.2;
  hermitLanternLight.castShadow = true;

  hermitLanternPivot.add(lanternHook, lanternGlass, hermitLanternLight);
  hermitStaffGroup.add(hermitLanternPivot);
  hermitGroup.add(hermitStaffGroup);

  // Tiny moth orbiting the hermit's lantern
  const lanternMoth = new Mesh(
    new OctahedronGeometry(0.032, 0),
    new MeshBasicMaterial({ color: 0xfff0c2 }),
  );
  lanternMoth.position.set(0.65, 1.65, 0.25);
  hermitGroup.add(lanternMoth);

  // Rusty key glinting at the hermit's belt (hidden once handed over!)
  const hermitKeyGroup = new Group();
  hermitKeyGroup.position.set(-0.28, 0.88, 0.28);
  const keyMat = new MeshStandardMaterial({
    color: 0xc27b3a,
    emissive: 0x5c3008,
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.38,
  });
  const keyBow = new Mesh(new TorusGeometry(0.075, 0.02, 8, 16), keyMat);
  const keyShaft = new Mesh(new CylinderGeometry(0.016, 0.016, 0.2, 6), keyMat);
  keyShaft.position.y = -0.15;
  const keyTooth = new Mesh(new BoxGeometry(0.06, 0.024, 0.02), keyMat);
  keyTooth.position.set(0.03, -0.21, 0);
  hermitKeyGroup.add(keyBow, keyShaft, keyTooth);
  hermitGroup.add(hermitKeyGroup);

  // Dual audio-reactive speaking rings beneath the hermit
  const hermitSpeakRing = new Mesh(
    new RingGeometry(0.62, 0.78, 32),
    new MeshBasicMaterial({
      color: 0x5fb88a,
      transparent: true,
      opacity: 0.18,
      side: DoubleSide,
    }),
  );
  hermitSpeakRing.rotation.x = -Math.PI / 2;
  hermitSpeakRing.position.y = 0.03;

  const hermitSpeakRingInner = new Mesh(
    new RingGeometry(0.42, 0.52, 32),
    new MeshBasicMaterial({
      color: 0xe0b25c,
      transparent: true,
      opacity: 0.0,
      side: DoubleSide,
    }),
  );
  hermitSpeakRingInner.rotation.x = -Math.PI / 2;
  hermitSpeakRingInner.position.y = 0.04;
  hermitGroup.add(hermitSpeakRing, hermitSpeakRingInner);

  const hermitHit = new Mesh(
    new CylinderGeometry(0.64, 0.64, 1.95, 12),
    new MeshBasicMaterial({ visible: false }),
  );
  hermitHit.position.y = 0.98;
  tagInteractive(
    hermitHit,
    {
      id: "hermit",
      room: "clearing",
      label: "The Hermit",
      subtitle: "Click to ask about the cottage & cellar",
      command: "talk to the hermit about the cottage and cellar",
      accent: "#5fb88a",
    },
    interactives,
  );
  hermitGroup.add(hermitHit);
  group.add(hermitGroup);

  // The Abandoned Cottage sitting to the east
  const cottageExterior = new Group();
  cottageExterior.position.set(7.4, 0, 0);

  const cottageWallMat = new MeshStandardMaterial({
    map: textures.mossyStone,
    color: 0x76756b,
    roughness: 0.9,
  });
  const cottageRoofMat = new MeshStandardMaterial({
    color: 0x2d382c,
    roughness: 0.94,
  });
  const cottageBody = new Mesh(new BoxGeometry(3.8, 2.7, 4.4), cottageWallMat);
  cottageBody.position.y = 1.35;
  cottageBody.castShadow = true;
  cottageBody.receiveShadow = true;
  cottageExterior.add(cottageBody);

  const roof = new Mesh(new ConeGeometry(3.3, 1.95, 4), cottageRoofMat);
  roof.position.y = 3.65;
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.0, 1, 1.14);
  roof.castShadow = true;
  cottageExterior.add(roof);

  const chimney = new Mesh(new BoxGeometry(0.65, 1.8, 0.65), cottageWallMat);
  chimney.position.set(0.7, 3.6, -1.2);
  chimney.rotation.z = 0.06;
  cottageExterior.add(chimney);

  // Faint drifting mist/smoke puffs curling above the abandoned chimney
  const chimneySmoke: Array<{ mesh: Mesh; phase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const puff = new Mesh(
      new DodecahedronGeometry(0.24, 1),
      new MeshBasicMaterial({
        color: 0x99aba6,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }),
    );
    puff.position.set(0.7, 4.6 + i * 0.45, -1.2);
    chimneySmoke.push({ mesh: puff, phase: i * 1.5 });
    cottageExterior.add(puff);
  }

  const cottageDoor = new Mesh(
    new BoxGeometry(0.18, 1.82, 1.05),
    new MeshStandardMaterial({
      color: 0x4b3320,
      roughness: 0.84,
      emissive: 0x2a1808,
      emissiveIntensity: 0.35,
    }),
  );
  cottageDoor.position.set(-1.92, 0.91, 0);
  cottageExterior.add(cottageDoor);

  const porchLight = new PointLight(0xe5a24a, 2.8, 6.5, 1.7);
  porchLight.position.set(-2.3, 2.0, 0.72);
  cottageExterior.add(porchLight);

  const cottageHit = new Mesh(
    new BoxGeometry(4.2, 3.6, 4.6),
    new MeshBasicMaterial({ visible: false }),
  );
  cottageHit.position.set(0, 1.8, 0);
  tagInteractive(
    cottageHit,
    {
      id: "exit_east",
      room: "clearing",
      label: "Abandoned Cottage (East)",
      subtitle: "Click to go east into the cottage",
      command: "go east",
      accent: "#e0b25c",
    },
    interactives,
  );
  cottageExterior.add(cottageHit);
  group.add(cottageExterior);

  // Drifting fireflies
  const fireflyCount = 38;
  const fireflies = new InstancedMesh(
    new OctahedronGeometry(0.044, 0),
    new MeshBasicMaterial({ color: 0xd9f28b }),
    fireflyCount,
  );
  const fireflySeeds: Array<{
    base: Vector3;
    speed: number;
    phase: number;
    amp: number;
  }> = [];
  const dummy = new Matrix4();
  for (let i = 0; i < fireflyCount; i++) {
    const angle = (i / fireflyCount) * Math.PI * 2 * 2.3;
    const rad = 1.2 + ((i * 19) % 10) * 0.55;
    const base = new Vector3(
      Math.cos(angle) * rad,
      0.65 + ((i * 29) % 10) * 0.24,
      Math.sin(angle) * rad,
    );
    fireflySeeds.push({
      base,
      speed: 0.55 + (i % 5) * 0.18,
      phase: i * 1.1,
      amp: 0.25 + (i % 4) * 0.09,
    });
    dummy.makeTranslation(base.x, base.y, base.z);
    fireflies.setMatrixAt(i, dummy);
  }
  group.add(fireflies);

  return {
    group,
    hermitGroup,
    hermitBody,
    hermitHeadGroup,
    hermitEyesGroup,
    hermitBeard,
    hermitStaffGroup,
    hermitLanternPivot,
    hermitLanternLight,
    hermitKeyGroup,
    hermitSpeakRing,
    hermitSpeakRingInner,
    lanternMoth,
    treeGroups,
    canopyGroups,
    mistRings,
    chimneySmoke,
    porchLight,
    fireflies,
    fireflySeeds,
  };
}

/**
 * Room 2: The Abandoned Cottage
 * "Dust, a cold hearth, and a trapdoor set into the floorboards."
 */
function buildCottage(textures: ProceduralTextures, interactives: Object3D[]) {
  const group = new Group();
  group.name = "room-cottage";

  const floorMat = new MeshStandardMaterial({
    map: textures.woodPlanks,
    roughness: 0.86,
    metalness: 0.04,
  });
  const wallMat = new MeshStandardMaterial({
    map: textures.mossyStone,
    color: 0x69645a,
    roughness: 0.92,
  });
  const timberMat = new MeshStandardMaterial({
    color: 0x3b291c,
    roughness: 0.88,
  });

  const floor = new Mesh(new BoxGeometry(9.2, 0.24, 8.2), floorMat);
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  group.add(floor);

  const northWall = new Mesh(new BoxGeometry(9.2, 4.4, 0.35), wallMat);
  northWall.position.set(0, 2.2, -4.1);
  northWall.receiveShadow = true;
  const westWall = new Mesh(new BoxGeometry(0.35, 4.4, 8.2), wallMat);
  westWall.position.set(-4.6, 2.2, 0);
  westWall.receiveShadow = true;
  const eastWall = new Mesh(new BoxGeometry(0.35, 4.4, 8.2), wallMat);
  eastWall.position.set(4.6, 2.2, 0);
  eastWall.receiveShadow = true;
  group.add(northWall, westWall, eastWall);

  for (const xPos of [-4.35, 4.35]) {
    for (const zPos of [-3.85, 3.85]) {
      const post = new Mesh(new BoxGeometry(0.28, 4.4, 0.28), timberMat);
      post.position.set(xPos, 2.2, zPos);
      group.add(post);
    }
  }
  for (const zBeam of [-2.6, 0, 2.6]) {
    const beam = new Mesh(new BoxGeometry(9.0, 0.22, 0.24), timberMat);
    beam.position.set(0, 4.25, zBeam);
    group.add(beam);
  }

  // Gently swaying iron ceiling lantern hanging from the center rafter
  const hangingLanternPivot = new Group();
  hangingLanternPivot.position.set(-1.4, 4.15, -0.5);
  const chain = new Mesh(
    new CylinderGeometry(0.015, 0.015, 0.95, 5),
    new MeshStandardMaterial({ color: 0x2a2c2e, metalness: 0.8 }),
  );
  chain.position.y = -0.47;
  const lampCage = new Mesh(
    new OctahedronGeometry(0.14, 0),
    new MeshStandardMaterial({
      color: 0xffd596,
      emissive: 0xc98a3b,
      emissiveIntensity: 1.35,
      roughness: 0.3,
    }),
  );
  lampCage.position.y = -1.0;
  const ceilingLight = new PointLight(0xf0b565, 2.8, 7.5, 1.7);
  ceilingLight.position.y = -1.05;
  hangingLanternPivot.add(chain, lampCage, ceilingLight);
  group.add(hangingLanternPivot);

  // Cold stone hearth on the North wall
  const hearth = new Group();
  hearth.position.set(0, 0, -3.55);
  const hearthMat = new MeshStandardMaterial({
    map: textures.mossyStone,
    color: 0x55585a,
    roughness: 0.94,
  });
  const mantel = new Mesh(new BoxGeometry(2.6, 0.24, 0.95), timberMat);
  mantel.position.set(0, 1.95, 0.05);
  const leftPillar = new Mesh(new BoxGeometry(0.55, 1.95, 0.85), hearthMat);
  leftPillar.position.set(-0.98, 0.97, 0);
  const rightPillar = leftPillar.clone();
  rightPillar.position.x = 0.98;
  const chimneyBreast = new Mesh(new BoxGeometry(2.1, 2.35, 0.78), hearthMat);
  chimneyBreast.position.set(0, 3.15, -0.05);
  const fireboxBack = new Mesh(
    new BoxGeometry(1.45, 1.8, 0.18),
    new MeshStandardMaterial({ color: 0x171819, roughness: 1 }),
  );
  fireboxBack.position.set(0, 0.9, -0.32);
  const ash = new Mesh(
    new CylinderGeometry(0.58, 0.68, 0.08, 12),
    new MeshStandardMaterial({ color: 0x6f7375, roughness: 1 }),
  );
  ash.position.set(0, 0.04, 0.02);
  const charredMat = new MeshStandardMaterial({
    color: 0x1e1d1c,
    roughness: 0.98,
  });
  const log1 = new Mesh(new CylinderGeometry(0.08, 0.09, 0.9, 7), charredMat);
  log1.rotation.z = Math.PI / 2;
  log1.rotation.y = 0.28;
  log1.position.set(-0.04, 0.14, 0.05);
  const log2 = new Mesh(new CylinderGeometry(0.07, 0.08, 0.82, 7), charredMat);
  log2.rotation.z = Math.PI / 2 - 0.18;
  log2.rotation.y = -0.35;
  log2.position.set(0.05, 0.22, -0.02);
  hearth.add(
    mantel,
    leftPillar,
    rightPillar,
    chimneyBreast,
    fireboxBack,
    ash,
    log1,
    log2,
  );
  group.add(hearth);

  // Dusty moonlight window shaft on East wall
  const windowFrame = new Mesh(new BoxGeometry(0.16, 1.35, 1.2), timberMat);
  windowFrame.position.set(4.42, 2.45, -1.1);
  const windowPane = new Mesh(
    new PlaneGeometry(1.0, 1.15),
    new MeshBasicMaterial({ color: 0x8fb5d6, side: DoubleSide }),
  );
  windowPane.rotation.y = -Math.PI / 2;
  windowPane.position.set(4.33, 2.45, -1.1);
  group.add(windowFrame, windowPane);

  const lightShaft = new Mesh(
    new ConeGeometry(1.45, 5.4, 16, 1, true),
    new MeshBasicMaterial({
      color: 0x9ec4e8,
      transparent: true,
      opacity: 0.075,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  lightShaft.position.set(2.35, 1.45, -0.9);
  lightShaft.rotation.z = 0.72;
  group.add(lightShaft);

  // Oak table holding the Unlabeled Potion
  const tableGroup = new Group();
  tableGroup.position.set(2.55, 0, -0.65);
  const tableTop = new Mesh(new BoxGeometry(1.65, 0.12, 1.05), timberMat);
  tableTop.position.y = 0.94;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);
  for (const lx of [-0.7, 0.7]) {
    for (const lz of [-0.42, 0.42]) {
      const leg = new Mesh(new BoxGeometry(0.1, 0.92, 0.1), timberMat);
      leg.position.set(lx, 0.46, lz);
      leg.castShadow = true;
      tableGroup.add(leg);
    }
  }
  group.add(tableGroup);

  // Unlabeled Potion + orbiting magical elixir sparks
  const potionGroup = new Group();
  potionGroup.position.set(2.55, 1.02, -0.65);

  const elixirMat = new MeshStandardMaterial({
    color: 0x52e3a8,
    emissive: 0x26b587,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.1,
  });
  const flaskBody = new Mesh(new SphereGeometry(0.19, 16, 16), elixirMat);
  flaskBody.position.y = 0.19;
  const flaskNeck = new Mesh(
    new CylinderGeometry(0.065, 0.085, 0.18, 12),
    new MeshStandardMaterial({
      color: 0xaad9c9,
      roughness: 0.15,
      transparent: true,
      opacity: 0.75,
    }),
  );
  flaskNeck.position.y = 0.4;
  const cork = new Mesh(
    new CylinderGeometry(0.055, 0.048, 0.09, 8),
    new MeshStandardMaterial({ color: 0x8f6b43, roughness: 0.9 }),
  );
  cork.position.y = 0.51;
  const blankTag = new Mesh(
    new BoxGeometry(0.14, 0.09, 0.015),
    new MeshStandardMaterial({ color: 0xe3d6b8, roughness: 0.9 }),
  );
  blankTag.position.set(0, 0.22, 0.19);
  blankTag.rotation.z = -0.14;

  const potionLight = new PointLight(0x4be3a8, 3.4, 5.4, 1.8);
  potionLight.position.set(0, 0.34, 0);
  potionGroup.add(flaskBody, flaskNeck, cork, blankTag, potionLight);

  const potionOrbs: Array<{ mesh: Mesh; phase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const orb = new Mesh(
      new OctahedronGeometry(0.028, 0),
      new MeshBasicMaterial({ color: 0x9bffd4 }),
    );
    potionOrbs.push({ mesh: orb, phase: i * 1.57 });
    potionGroup.add(orb);
  }

  const potionHit = new Mesh(
    new CylinderGeometry(0.36, 0.36, 0.75, 10),
    new MeshBasicMaterial({ visible: false }),
  );
  potionHit.position.y = 0.34;
  tagInteractive(
    potionHit,
    {
      id: "potion",
      room: "cottage",
      label: "Unlabeled Potion",
      subtitle: "Click to pick up the glowing flask",
      command: "take the unlabeled potion",
      accent: "#5fb88a",
    },
    interactives,
  );
  potionGroup.add(potionHit);
  group.add(potionGroup);

  // Trapdoor set into the floorboards
  const trapdoorWell = new Group();
  trapdoorWell.position.set(-0.35, 0.02, 0.75);

  const darkShaft = new Mesh(
    new PlaneGeometry(1.52, 1.52),
    new MeshBasicMaterial({ color: 0x050607 }),
  );
  darkShaft.rotation.x = -Math.PI / 2;
  darkShaft.position.y = 0.005;
  trapdoorWell.add(darkShaft);

  const frameMat = new MeshStandardMaterial({
    color: 0x2a1d13,
    roughness: 0.88,
  });
  const frameTop = new Mesh(new BoxGeometry(1.86, 0.08, 0.16), frameMat);
  frameTop.position.set(0, 0.04, -0.84);
  const frameBottom = frameTop.clone();
  frameBottom.position.z = 0.84;
  const frameLeft = new Mesh(new BoxGeometry(0.16, 0.08, 1.56), frameMat);
  frameLeft.position.set(-0.84, 0.04, 0);
  const frameRight = frameLeft.clone();
  frameRight.position.x = 0.84;
  trapdoorWell.add(frameTop, frameBottom, frameLeft, frameRight);

  const trapdoorPivot = new Group();
  trapdoorPivot.position.set(0, 0.06, -0.76);

  const hatchMat = new MeshStandardMaterial({
    map: textures.woodPlanks,
    color: 0x6b4b32,
    roughness: 0.8,
  });
  const hatchLeaf = new Mesh(new BoxGeometry(1.54, 0.1, 1.54), hatchMat);
  hatchLeaf.position.set(0, 0, 0.76);
  hatchLeaf.castShadow = true;
  hatchLeaf.receiveShadow = true;
  trapdoorPivot.add(hatchLeaf);

  const ironMat = new MeshStandardMaterial({
    color: 0x2d3033,
    metalness: 0.82,
    roughness: 0.42,
  });
  for (const sx of [-0.48, 0.48]) {
    const strap = new Mesh(new BoxGeometry(0.12, 0.12, 1.48), ironMat);
    strap.position.set(sx, 0.01, 0.76);
    trapdoorPivot.add(strap);
  }
  const pullRing = new Mesh(new TorusGeometry(0.11, 0.024, 8, 16), ironMat);
  pullRing.rotation.x = Math.PI / 2;
  pullRing.position.set(0, 0.08, 1.32);
  trapdoorPivot.add(pullRing);

  const trapdoorPadlock = new Group();
  trapdoorPadlock.position.set(0, 0.14, 1.48);
  const lockBody = new Mesh(
    new BoxGeometry(0.22, 0.24, 0.12),
    new MeshStandardMaterial({
      color: 0xc99642,
      emissive: 0x5c3c0a,
      emissiveIntensity: 0.65,
      metalness: 0.84,
      roughness: 0.34,
    }),
  );
  const lockShackle = new Mesh(
    new TorusGeometry(0.08, 0.022, 8, 16, Math.PI),
    ironMat,
  );
  lockShackle.position.y = 0.12;
  trapdoorPadlock.add(lockBody, lockShackle);
  trapdoorPivot.add(trapdoorPadlock);
  trapdoorWell.add(trapdoorPivot);

  const trapdoorInteractMesh = new Mesh(
    new BoxGeometry(1.9, 0.75, 1.9),
    new MeshBasicMaterial({ visible: false }),
  );
  trapdoorInteractMesh.position.set(0, 0.35, 0);
  tagInteractive(
    trapdoorInteractMesh,
    {
      id: "trapdoor",
      room: "cottage",
      label: "Trapdoor (Locked)",
      subtitle: "Click to unlock the trapdoor",
      command: "unlock trapdoor",
      accent: "#f09d4c",
    },
    interactives,
  );
  trapdoorWell.add(trapdoorInteractMesh);
  group.add(trapdoorWell);

  // West door leading back out to the clearing
  const westDoorGroup = new Group();
  westDoorGroup.position.set(-4.38, 0, 0.4);
  const westDoor = new Mesh(
    new BoxGeometry(0.18, 2.25, 1.25),
    new MeshStandardMaterial({ color: 0x4c3422, roughness: 0.85 }),
  );
  westDoor.position.y = 1.12;
  const doorHandle = new Mesh(new SphereGeometry(0.06, 8, 8), ironMat);
  doorHandle.position.set(0.12, 1.05, 0.42);
  westDoorGroup.add(westDoor, doorHandle);

  const westDoorHit = new Mesh(
    new BoxGeometry(0.65, 2.35, 1.45),
    new MeshBasicMaterial({ visible: false }),
  );
  westDoorHit.position.set(0.2, 1.15, 0);
  tagInteractive(
    westDoorHit,
    {
      id: "exit_west",
      room: "cottage",
      label: "Cottage Door (West)",
      subtitle: "Click to step back into the mossy clearing",
      command: "go west",
      accent: "#e0b25c",
    },
    interactives,
  );
  westDoorGroup.add(westDoorHit);
  group.add(westDoorGroup);

  // Floating dust motes
  const dustCount = 48;
  const dustMotes = new InstancedMesh(
    new OctahedronGeometry(0.022, 0),
    new MeshBasicMaterial({
      color: 0xd8e6f0,
      transparent: true,
      opacity: 0.55,
    }),
    dustCount,
  );
  const dustSeeds: Array<{ base: Vector3; speed: number; phase: number }> = [];
  const dummy = new Matrix4();
  for (let i = 0; i < dustCount; i++) {
    const base = new Vector3(
      -2.6 + ((i * 31) % 100) * 0.062,
      0.45 + ((i * 17) % 100) * 0.032,
      -2.5 + ((i * 43) % 100) * 0.05,
    );
    dustSeeds.push({ base, speed: 0.34 + (i % 5) * 0.08, phase: i * 0.7 });
    dummy.makeTranslation(base.x, base.y, base.z);
    dustMotes.setMatrixAt(i, dummy);
  }
  group.add(dustMotes);

  return {
    group,
    potionGroup,
    potionLight,
    potionOrbs,
    trapdoorPivot,
    trapdoorPadlock,
    trapdoorInteractMesh,
    hangingLanternPivot,
    lightShaft,
    dustMotes,
    dustSeeds,
  };
}

/**
 * Room 3: The Cellar
 * "Earthen walls and the smell of old coins."
 */
function buildCellar(textures: ProceduralTextures, interactives: Object3D[]) {
  const group = new Group();
  group.name = "room-cellar";

  const earthMat = new MeshStandardMaterial({
    map: textures.earthWall,
    roughness: 0.96,
    metalness: 0.03,
  });
  const timberMat = new MeshStandardMaterial({
    color: 0x342316,
    roughness: 0.92,
  });

  const floor = new Mesh(new BoxGeometry(8.4, 0.24, 7.6), earthMat);
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  group.add(floor);

  const northWall = new Mesh(new BoxGeometry(8.4, 4.1, 0.45), earthMat);
  northWall.position.set(0, 2.05, -3.8);
  northWall.receiveShadow = true;
  const westWall = new Mesh(new BoxGeometry(0.45, 4.1, 7.6), earthMat);
  westWall.position.set(-4.2, 2.05, 0);
  westWall.receiveShadow = true;
  const eastWall = new Mesh(new BoxGeometry(0.45, 4.1, 7.6), earthMat);
  eastWall.position.set(4.2, 2.05, 0);
  eastWall.receiveShadow = true;
  group.add(northWall, westWall, eastWall);

  for (const xPos of [-3.75, -1.25, 1.25, 3.75]) {
    const post = new Mesh(new BoxGeometry(0.28, 4.1, 0.28), timberMat);
    post.position.set(xPos, 2.05, -3.48);
    post.castShadow = true;
    group.add(post);
  }
  for (const zPos of [-2.4, 0, 2.4]) {
    const rafter = new Mesh(new BoxGeometry(8.2, 0.26, 0.26), timberMat);
    rafter.position.set(0, 3.95, zPos);
    group.add(rafter);
  }

  // Aged oak barrels
  const barrelMat = new MeshStandardMaterial({
    color: 0x4f3520,
    roughness: 0.86,
  });
  for (const [bx, bz, bh] of [
    [-2.95, -2.4, 1.1],
    [-2.05, -2.65, 1.0],
  ] as Array<[number, number, number]>) {
    const barrel = new Mesh(
      new CylinderGeometry(0.42, 0.38, bh, 12),
      barrelMat,
    );
    barrel.position.set(bx, bh / 2, bz);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    group.add(barrel);
  }

  // Flickering wall torches + rising embers
  const torchLights: PointLight[] = [];
  const torchFlames: Mesh[] = [];
  const torchInnerFlames: Mesh[] = [];
  const emberSeeds: Array<{
    origin: Vector3;
    speed: number;
    phase: number;
    spread: number;
  }> = [];
  const torchPositions: Array<[number, number, number, number]> = [
    [-3.82, 2.35, -0.4, 0.28],
    [3.82, 2.35, -0.6, -0.28],
  ];
  for (const [tx, ty, tz, tilt] of torchPositions) {
    const torch = new Group();
    torch.position.set(tx, ty, tz);
    const handle = new Mesh(
      new CylinderGeometry(0.05, 0.035, 0.65, 7),
      timberMat,
    );
    handle.rotation.z = tilt;
    torch.add(handle);

    const flameX = tilt > 0 ? 0.1 : -0.1;
    const flame = new Mesh(
      new ConeGeometry(0.12, 0.34, 8),
      new MeshBasicMaterial({ color: 0xff8c2b }),
    );
    flame.position.set(flameX, 0.36, 0);
    torch.add(flame);
    torchFlames.push(flame);

    const innerFlame = new Mesh(
      new ConeGeometry(0.065, 0.2, 7),
      new MeshBasicMaterial({ color: 0xffe58a }),
    );
    innerFlame.position.set(flameX, 0.32, 0);
    torch.add(innerFlame);
    torchInnerFlames.push(innerFlame);

    const light = new PointLight(0xff9b3d, 7.6, 10.5, 1.55);
    light.position.set(tilt > 0 ? 0.24 : -0.24, 0.42, 0);
    light.castShadow = true;
    torch.add(light);
    torchLights.push(light);

    for (let e = 0; e < 8; e++) {
      emberSeeds.push({
        origin: new Vector3(tx + flameX, ty + 0.45, tz),
        speed: 0.55 + (e % 4) * 0.2,
        phase: e * 0.78 + (tilt > 0 ? 0 : 2.1),
        spread: 0.14 + (e % 3) * 0.06,
      });
    }

    group.add(torch);
  }

  const torchEmbers = new InstancedMesh(
    new OctahedronGeometry(0.022, 0),
    new MeshBasicMaterial({ color: 0xffc15e }),
    emberSeeds.length,
  );
  group.add(torchEmbers);

  // Damp cellar water droplet falling from rafters into a subtle floor ripple
  const waterDrop = new Mesh(
    new SphereGeometry(0.028, 8, 8),
    new MeshBasicMaterial({
      color: 0x99c6e0,
      transparent: true,
      opacity: 0.85,
    }),
  );
  waterDrop.position.set(-0.35, 3.8, -1.6);
  const waterRipple = new Mesh(
    new RingGeometry(0.08, 0.14, 24),
    new MeshBasicMaterial({
      color: 0x8bbbd8,
      transparent: true,
      opacity: 0.45,
      side: DoubleSide,
    }),
  );
  waterRipple.rotation.x = -Math.PI / 2;
  waterRipple.position.set(-0.35, 0.02, -1.6);
  group.add(waterDrop, waterRipple);

  // Wooden ladder ascending up to the cottage trapdoor + cool shaft of light
  const ladderGroup = new Group();
  ladderGroup.position.set(-1.95, 0, 1.2);
  ladderGroup.rotation.y = 0.25;

  for (const railX of [-0.34, 0.34]) {
    const rail = new Mesh(new BoxGeometry(0.09, 4.2, 0.09), timberMat);
    rail.position.set(railX, 2.0, 0);
    rail.rotation.x = -0.18;
    rail.castShadow = true;
    ladderGroup.add(rail);
  }
  for (let r = 0; r < 9; r++) {
    const y = 0.35 + r * 0.42;
    const z = -y * 0.18;
    const rung = new Mesh(
      new CylinderGeometry(0.035, 0.035, 0.72, 6),
      timberMat,
    );
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, y, z);
    ladderGroup.add(rung);
  }

  const shaftBeam = new Mesh(
    new CylinderGeometry(0.65, 1.35, 4.1, 16, 1, true),
    new MeshBasicMaterial({
      color: 0x9ec4e8,
      transparent: true,
      opacity: 0.07,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  shaftBeam.position.set(0, 2.05, -0.35);
  ladderGroup.add(shaftBeam);

  const ladderHit = new Mesh(
    new BoxGeometry(1.15, 3.8, 1.25),
    new MeshBasicMaterial({ visible: false }),
  );
  ladderHit.position.set(0, 1.9, -0.2);
  tagInteractive(
    ladderHit,
    {
      id: "exit_up",
      room: "cellar",
      label: "Cellar Ladder (Up)",
      subtitle: "Click to climb back up to the cottage",
      command: "go up",
      accent: "#e0b25c",
    },
    interactives,
  );
  ladderGroup.add(ladderHit);
  group.add(ladderGroup);

  // Stone plinth + open iron-bound coffer
  const chestStone = new Mesh(
    new BoxGeometry(2.1, 0.38, 1.45),
    new MeshStandardMaterial({
      map: textures.mossyStone,
      color: 0x5c574f,
      roughness: 0.9,
    }),
  );
  chestStone.position.set(1.35, 0.19, -1.35);
  chestStone.receiveShadow = true;
  group.add(chestStone);

  const chestBase = new Mesh(
    new BoxGeometry(1.25, 0.56, 0.78),
    new MeshStandardMaterial({ color: 0x452d1a, roughness: 0.84 }),
  );
  chestBase.position.set(1.35, 0.66, -1.35);
  chestBase.castShadow = true;
  group.add(chestBase);

  const chestLid = new Mesh(
    new BoxGeometry(1.25, 0.14, 0.78),
    new MeshStandardMaterial({ color: 0x3b2615, roughness: 0.85 }),
  );
  chestLid.position.set(1.35, 1.18, -1.78);
  chestLid.rotation.x = -1.15;
  group.add(chestLid);

  // Small Hoard of Old Coins
  const hoardGroup = new Group();
  hoardGroup.position.set(1.35, 0.88, -1.35);

  const goldMat = new MeshStandardMaterial({
    color: 0xe8b948,
    emissive: 0x5c3c06,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.24,
  });

  const mound = new Mesh(new DodecahedronGeometry(0.42, 1), goldMat);
  mound.scale.set(1.25, 0.55, 0.78);
  mound.position.y = 0.08;
  hoardGroup.add(mound);

  const coinCount = 52;
  const coins = new InstancedMesh(
    new CylinderGeometry(0.068, 0.068, 0.018, 12),
    goldMat,
    coinCount,
  );
  const coinMatrix = new Matrix4();
  const coinPos = new Vector3();
  const coinQuat = new Quaternion();
  const coinScale = new Vector3(1, 1, 1);
  for (let i = 0; i < coinCount; i++) {
    const inside = i < 34;
    const angle = i * 2.399;
    const r = inside ? ((i % 7) / 7) * 0.46 : 0.45 + ((i % 5) / 5) * 0.42;
    const x = Math.cos(angle) * r;
    const z = inside
      ? Math.sin(angle) * r * 0.55
      : 0.25 + Math.abs(Math.sin(angle)) * 0.42;
    const y = inside ? 0.1 + ((i * 13) % 10) * 0.022 : -0.49;
    coinPos.set(x, y, z);
    coinQuat.setFromEuler(
      new Euler(
        inside ? ((i % 5) - 2) * 0.16 : 0,
        angle,
        inside ? ((i % 3) - 1) * 0.18 : 0,
      ),
    );
    coinMatrix.compose(coinPos, coinQuat, coinScale);
    coins.setMatrixAt(i, coinMatrix);
  }
  coins.castShadow = true;
  hoardGroup.add(coins);

  const hoardLight = new PointLight(0xffcb57, 4.4, 5.5, 1.7);
  hoardLight.position.set(0, 0.55, 0.2);
  hoardGroup.add(hoardLight);

  const hoardHit = new Mesh(
    new BoxGeometry(1.65, 1.05, 1.35),
    new MeshBasicMaterial({ visible: false }),
  );
  hoardHit.position.set(0, 0.15, 0.1);
  tagInteractive(
    hoardHit,
    {
      id: "hoard",
      room: "cellar",
      label: "Small Hoard of Coins",
      subtitle: "Click to take the old gold coins",
      command: "take the small hoard of coins",
      accent: "#e0b25c",
    },
    interactives,
  );
  hoardGroup.add(hoardHit);
  group.add(hoardGroup);

  // Warm golden cellar dust sparkles
  const sparkleCount = 34;
  const sparkles = new InstancedMesh(
    new OctahedronGeometry(0.024, 0),
    new MeshBasicMaterial({ color: 0xffd678, transparent: true, opacity: 0.7 }),
    sparkleCount,
  );
  const sparkleSeeds: Array<{ base: Vector3; speed: number; phase: number }> =
    [];
  const dummy = new Matrix4();
  for (let i = 0; i < sparkleCount; i++) {
    const base = new Vector3(
      -2.4 + ((i * 23) % 100) * 0.055,
      0.5 + ((i * 19) % 100) * 0.026,
      -2.2 + ((i * 37) % 100) * 0.044,
    );
    sparkleSeeds.push({ base, speed: 0.45 + (i % 4) * 0.12, phase: i * 0.9 });
    dummy.makeTranslation(base.x, base.y, base.z);
    sparkles.setMatrixAt(i, dummy);
  }
  group.add(sparkles);

  return {
    group,
    hoardGroup,
    hoardLight,
    torchLights,
    torchFlames,
    torchInnerFlames,
    torchEmbers,
    emberSeeds,
    waterDrop,
    waterRipple,
    sparkles,
    sparkleSeeds,
  };
}

export function buildAllRooms(textures: ProceduralTextures): RoomHandles {
  const interactives: Object3D[] = [];
  const narratorWisp = buildNarratorWisp();
  const clearing = buildClearing(textures, interactives);
  const cottage = buildCottage(textures, interactives);
  const cellar = buildCellar(textures, interactives);

  return {
    narratorWisp,
    clearing,
    cottage,
    cellar,
    interactives,
  };
}
