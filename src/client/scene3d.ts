// The 3D hallway. Everything is generated from boxes and cylinders (no models,
// textures or images). The camera walks down the hall as the player moves on the
// 2D board; the 2D board stays the source of truth, this view only mirrors it.

import {
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  FogExp2,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderer,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import type { DailyBoard, ThemeId } from '../shared/types';

export type SceneEffect = 'ladder' | 'ghost' | 'blocked' | 'treasure' | 'win' | 'lose';

export type HouseScene = {
  setPos(tile: number): void;
  effect(kind: SceneEffect): void;
  dispose(): void;
};

type ThemeColors = { fog: number; floor: number; wall: number; lamp: number };

const THEMES: Record<ThemeId, ThemeColors> = {
  'stair-shadows': { fog: 0x0b0812, floor: 0x3a2d4a, wall: 0x2a1f39, lamp: 0xf2a93b },
  'attic-haunt': { fog: 0x120d08, floor: 0x4a3828, wall: 0x33261a, lamp: 0xffc15a },
  'cellar-claws': { fog: 0x06100f, floor: 0x2c4440, wall: 0x1b2e2b, lamp: 0x9be8d2 },
};

const TILE = 2; // distance between tiles along the hall
const HALL_W = 2.8;
const WALL_H = 3;
const tileZ = (n: number): number => -n * TILE;

export type SceneOptions = {
  reduceMotion: boolean;
  onSlow: () => void;
};

export function createHouseScene(canvas: HTMLCanvasElement, board: DailyBoard, opts: SceneOptions): HouseScene {
  const theme = THEMES[board.theme];
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(theme.fog);

  const scene = new Scene();
  scene.fog = new FogExp2(theme.fog, 0.115); // thick, close fog: you only see a few tiles ahead

  const camera = new PerspectiveCamera(65, 1, 0.1, 70);
  scene.add(camera);

  // Two lights only: a dim ambient fill and the player's lantern.
  scene.add(new AmbientLight(0x4a3a66, 0.5));
  const lantern = new PointLight(theme.lamp, 9, 11, 1.6);
  lantern.position.set(0, 0.2, -0.5);
  camera.add(lantern);

  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const track = <T extends BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const mat = (color: number, emissive = 0x000000, emissiveIntensity = 1): MeshStandardMaterial => {
    const m = new MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness: 0.9, metalness: 0.0 });
    materials.push(m);
    return m;
  };

  const hallLen = TILE * 66;
  const hallMidZ = -hallLen / 2 + TILE;

  // Walls, ceiling, end wall.
  const wallGeo = track(new BoxGeometry(0.2, WALL_H, hallLen));
  const wallMat = mat(theme.wall);
  for (const side of [-1, 1]) {
    const wall = new Mesh(wallGeo, wallMat);
    wall.position.set((side * HALL_W) / 2 + side * 0.1, WALL_H / 2, hallMidZ);
    scene.add(wall);
  }
  const ceiling = new Mesh(track(new BoxGeometry(HALL_W + 0.4, 0.2, hallLen)), mat(0x120d1a));
  ceiling.position.set(0, WALL_H + 0.1, hallMidZ);
  scene.add(ceiling);
  const endWall = new Mesh(track(new BoxGeometry(HALL_W + 0.4, WALL_H + 0.4, 0.3)), mat(0x1b1426, 0x5a1d24, 0.6));
  endWall.position.set(0, WALL_H / 2, tileZ(65));
  scene.add(endWall);

  // Floor tiles, one instance per board tile, coloured by what is on the tile.
  const tileGeo = track(new BoxGeometry(HALL_W - 0.3, 0.1, TILE - 0.12));
  const tileMat = mat(0xffffff);
  const floor = new InstancedMesh(tileGeo, tileMat, 64);
  const m4 = new Matrix4();
  const base = new Color(theme.floor);
  const ladderFrom = new Set(board.ladders.map((j) => j.from));
  const ghostFrom = new Set(board.ghosts.map((j) => j.from));
  const chests = new Set(board.treasures);
  for (let n = 1; n <= 64; n++) {
    m4.makeTranslation(0, 0, tileZ(n));
    floor.setMatrixAt(n - 1, m4);
    const c = base.clone();
    if (ladderFrom.has(n)) c.set(0x8a6a2c);
    else if (ghostFrom.has(n)) c.set(0x7a2d2a);
    else if (chests.has(n)) c.set(0x2c7a70);
    else if (n % 2 === 0) c.multiplyScalar(0.8);
    floor.setColorAt(n - 1, c);
  }
  floor.instanceMatrix.needsUpdate = true;
  if (floor.instanceColor) floor.instanceColor.needsUpdate = true;
  scene.add(floor);

  // Ceiling beams and lit windows give the hall rhythm and a sense of speed.
  const beamGeo = track(new BoxGeometry(HALL_W + 0.2, 0.18, 0.22));
  const beams = new InstancedMesh(beamGeo, mat(0x241a30), 33);
  for (let i = 0; i < 33; i++) {
    m4.makeTranslation(0, WALL_H - 0.05, tileZ(i * 2 + 0.5));
    beams.setMatrixAt(i, m4);
  }
  scene.add(beams);

  const winGeo = track(new BoxGeometry(0.06, 1.1, 0.7));
  const winMat = mat(0x20182c, theme.lamp, 0.55);
  const windows = new InstancedMesh(winGeo, winMat, 32);
  for (let i = 0; i < 16; i++) {
    for (const side of [-1, 1]) {
      m4.makeTranslation((side * HALL_W) / 2 - side * 0.02, 1.6, tileZ(i * 4 + 2));
      windows.setMatrixAt(i * 2 + (side === 1 ? 1 : 0), m4);
    }
  }
  scene.add(windows);

  // Eyes in the walls: pairs of faint red lights that blink at different times.
  const eyeGeo = track(new BoxGeometry(0.07, 0.035, 0.03));
  const eyeMat = mat(0x220000, 0xff3a2a, 1.6);
  const EYES = 18;
  const eyes = new InstancedMesh(eyeGeo, eyeMat, EYES * 2);
  for (let i = 0; i < EYES; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = tileZ(4 + i * 3.4 + ((i * 7) % 3) * 0.6);
    const y = 0.7 + ((i * 5) % 7) * 0.28;
    for (const dx of [-0.07, 0.07]) {
      m4.makeTranslation((side * HALL_W) / 2 - side * 0.03, y, z + dx * 2.2);
      eyes.setMatrixAt(i * 2 + (dx < 0 ? 0 : 1), m4);
    }
  }
  scene.add(eyes);

  // Ladders: two rails and rungs standing on the tile.
  const railGeo = track(new BoxGeometry(0.08, 1.7, 0.08));
  const rungGeo = track(new BoxGeometry(0.62, 0.06, 0.06));
  const ladderMat = mat(0xd9a867, 0x6b4a14, 0.5);
  for (const n of ladderFrom) {
    const g = new Group();
    for (const x of [-0.3, 0.3]) {
      const rail = new Mesh(railGeo, ladderMat);
      rail.position.set(x, 0.9, 0);
      g.add(rail);
    }
    for (let r = 0; r < 5; r++) {
      const rung = new Mesh(rungGeo, ladderMat);
      rung.position.set(0, 0.3 + r * 0.34, 0);
      g.add(rung);
    }
    g.position.set(0, 0.05, tileZ(n));
    g.rotation.x = -0.18;
    scene.add(g);
  }

  // Ghost hands: sink into the floor, rise when they grab.
  const palmGeo = track(new BoxGeometry(0.55, 0.16, 0.5));
  const fingerGeo = track(new CylinderGeometry(0.05, 0.04, 0.55, 6));
  const handMat = mat(0xcfc6e0, 0xe87d72, 0.55);
  const hands = new Map<number, Group>();
  for (const n of ghostFrom) {
    const g = new Group();
    const palm = new Mesh(palmGeo, handMat);
    g.add(palm);
    for (let f = 0; f < 4; f++) {
      const finger = new Mesh(fingerGeo, handMat);
      finger.position.set(-0.21 + f * 0.14, 0.34, -0.06);
      finger.rotation.x = -0.25;
      g.add(finger);
    }
    g.position.set(0, -0.2, tileZ(n));
    scene.add(g);
    hands.set(n, g);
  }

  // Treasure chests: a box, a lid, and a warm glow.
  const chestBodyGeo = track(new BoxGeometry(0.7, 0.4, 0.5));
  const chestLidGeo = track(new BoxGeometry(0.72, 0.18, 0.52));
  const chestMat = mat(0x6a4a2a, 0x6b4a14, 0.4);
  const lockMat = mat(0xf2a93b, 0xf2a93b, 1.2);
  const lockGeo = track(new BoxGeometry(0.12, 0.14, 0.06));
  for (const n of chests) {
    const g = new Group();
    const body = new Mesh(chestBodyGeo, chestMat);
    body.position.y = 0.25;
    const lid = new Mesh(chestLidGeo, chestMat);
    lid.position.y = 0.54;
    const lock = new Mesh(lockGeo, lockMat);
    lock.position.set(0, 0.4, 0.27);
    g.add(body, lid, lock);
    g.position.set(0, 0.05, tileZ(n));
    scene.add(g);
  }

  // ---------- state, camera follow, effects ----------

  let targetTile = 1;
  let camZ = tileZ(1) + 3.2;
  let camY = 1.5;
  let shake = 0;
  let flashUntil = 0;
  let flashColor = theme.lamp;
  let handRise: { n: number; start: number } | null = null;
  let raf = 0;
  let last = performance.now();
  let blackoutUntil = 0;
  let nextBlackout = performance.now() + 6000;
  let disposed = false;

  const size = () => {
    const parent = canvas.parentElement;
    const w = parent?.clientWidth ?? 320;
    const h = parent?.clientHeight ?? 200;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  };
  size();
  const ro = new ResizeObserver(size);
  if (canvas.parentElement) ro.observe(canvas.parentElement);

  // Frame-rate guard: three very slow seconds in a row (under 12 fps) hand control back to the 2D board.
  let frames = 0;
  let windowStart = performance.now();
  let slowWindows = 0;
  let warmup = 4;
  let reportedSlow = false;

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) {
      last = now;
      return;
    }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const targetZ = tileZ(targetTile) + 3.2;
    camZ += (targetZ - camZ) * Math.min(1, dt * (opts.reduceMotion ? 20 : 5));
    const lift = Math.min(1, Math.abs(camZ - targetZ) / 14);
    camY = 1.5 + lift * 0.5;
    shake = Math.max(0, shake - dt * 2.4);
    const jitter = opts.reduceMotion ? 0 : shake * 0.12;
    // A slow, uneasy sway, like a held breath.
    const sway = opts.reduceMotion ? 0 : Math.sin(now / 1900) * 0.05;
    camera.position.set((Math.random() - 0.5) * jitter + sway, camY + (Math.random() - 0.5) * jitter + Math.abs(Math.sin(now / 950)) * (opts.reduceMotion ? 0 : 0.015), camZ);
    camera.lookAt(sway * 2, 1.2, camZ - 6);

    // The eyes blink (their glow dips to nothing now and then).
    if (!opts.reduceMotion) eyeMat.emissiveIntensity = Math.max(0, Math.sin(now / 1300) * 1.9 + Math.sin(now / 410) * 0.4);

    // Lantern flicker, or a colour flash while an effect plays.
    const flashing = now < flashUntil;
    lantern.color.setHex(flashing ? flashColor : theme.lamp);
    // Now and then the lantern gutters almost out for a moment (slow, never a strobe).
    if (!opts.reduceMotion && now > nextBlackout) {
      blackoutUntil = now + 140 + Math.random() * 160;
      nextBlackout = now + 7000 + Math.random() * 9000;
    }
    const gutter = now < blackoutUntil;
    lantern.intensity = gutter ? 1.6 : flashing ? 16 : 7.5 + (opts.reduceMotion ? 0 : Math.sin(now / 130) * 0.9 + Math.sin(now / 53) * 0.3);

    if (handRise) {
      const t = Math.min(1, (now - handRise.start) / 650);
      const hand = hands.get(handRise.n);
      if (hand) hand.position.y = -0.2 + Math.sin(t * Math.PI) * 0.75;
      if (t >= 1) handRise = null;
    }

    renderer.render(scene, camera);

    frames++;
    const span = now - windowStart;
    if (span >= 1000) {
      const fps = (frames * 1000) / span;
      frames = 0;
      windowStart = now;
      if (warmup > 0) {
        warmup--;
      } else if (fps < 12) {
        slowWindows++;
        if (slowWindows >= 3 && !reportedSlow) {
          reportedSlow = true;
          opts.onSlow();
        }
      } else {
        slowWindows = 0;
      }
    }
  };
  raf = requestAnimationFrame(frame);

  return {
    setPos(tile) {
      targetTile = Math.max(1, Math.min(64, tile));
    },
    effect(kind) {
      const now = performance.now();
      const color: Record<SceneEffect, number> = { ladder: 0xffd27a, ghost: 0xe87d72, blocked: 0x7fd1c0, treasure: 0xffd27a, win: 0xffffff, lose: 0xe87d72 };
      flashColor = color[kind];
      flashUntil = now + 450;
      if (kind === 'ghost' || kind === 'lose') shake = 1;
      if (kind === 'ghost') handRise = { n: targetTile, start: now };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      floor.dispose();
      beams.dispose();
      windows.dispose();
      eyes.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
