import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* =========================================================================
 *  Low-poly asset factories. Everything is built from primitives + merged
 *  geometry so the whole camp loads instantly with zero network requests.
 *  Origins sit at y = 0 (ground) so objects can be dropped onto terrain.
 * ========================================================================= */

export const MAT = {
  canvas: new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.92 }),
  canvasWarm: new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.9 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8b6340, roughness: 0.85 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({
    color: 0x9aa0a2,
    roughness: 0.35,
    metalness: 0.75,
  }),
  roof: new THREE.MeshStandardMaterial({ color: 0x3c5a45, roughness: 0.7 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xf0e9d8, roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8b8578, roughness: 1 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x22301f, roughness: 0.8 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0x9fc3c9,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.75,
  }),
  ember: new THREE.MeshStandardMaterial({
    color: 0xe0762a,
    emissive: 0xe0762a,
    emissiveIntensity: 1.6,
    roughness: 0.5,
  }),
  lamp: new THREE.MeshStandardMaterial({
    color: 0xffe6b0,
    emissive: 0xffca7a,
    emissiveIntensity: 1.1,
    roughness: 0.4,
  }),
  asphalt: new THREE.MeshStandardMaterial({ color: 0x6b6152, roughness: 1 }),
};

function m(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* ------------------------------------------------------------- Labels */

const labelCache = new Map<string, THREE.CanvasTexture>();

export function textTexture(
  text: string,
  {
    fg = "#0C1B13",
    bg = "#F7F2E6",
    accent = "",
    width = 256,
    height = 128,
    font = 700,
    size = 54,
  } = {},
) {
  const key = `${text}|${fg}|${bg}|${accent}|${width}x${height}|${size}`;
  const cached = labelCache.get(key);
  if (cached) return cached;

  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (ctx) {
    const r = 22;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(2, 2, width - 4, height - 4, r);
    ctx.fill();
    if (accent) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(2, height - 16, width - 4, 14, [0, 0, r, r]);
      ctx.fill();
    }
    ctx.fillStyle = fg;
    ctx.font = `${font} ${size}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, height / 2 - (accent ? 6 : 0), width - 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  labelCache.set(key, tex);
  return tex;
}

export function makeLabel(text: string, opts?: Parameters<typeof textTexture>[1]) {
  const tex = textTexture(text, opts);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.4, 2.2, 1);
  return sprite;
}

/* -------------------------------------------------------------- Tent */

export function makeTent(color = 0xd9a066, accent = 0x2f4a36) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  const shell = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.9 });

  // A-frame tarp
  const tarp = new THREE.CylinderGeometry(1.85, 1.85, 3.2, 3, 1, true);
  const tent = m(tarp, body, [0, 0.92, 0], [0, 0, Math.PI / 2]);
  tent.scale.set(1, 1, 0.86);
  g.add(tent);

  // Back panel
  const back = m(
    new THREE.CircleGeometry(1.6, 3),
    shell,
    [-1.58, 0.9, 0],
    [0, -Math.PI / 2, Math.PI],
  );
  back.scale.set(1, 0.86, 1);
  g.add(back);

  // Ground sheet
  g.add(
    m(
      new THREE.BoxGeometry(3.3, 0.08, 2.9),
      new THREE.MeshStandardMaterial({ color: 0x3a4a3c, roughness: 1 }),
      [0, 0.05, 0],
    ),
  );

  // Guy lines
  const line = new THREE.MeshStandardMaterial({ color: 0xd8cdb0 });
  for (const s of [-1, 1]) {
    const rope = m(
      new THREE.CylinderGeometry(0.025, 0.025, 2.6, 4),
      line,
      [s * 2.3, 0.75, 0],
      [0, 0, s * 0.75],
    );
    g.add(rope);
  }
  return g;
}

/* -------------------------------------------------------- Furniture */

export function makeCampTable() {
  const g = new THREE.Group();
  g.add(m(new THREE.BoxGeometry(1.7, 0.08, 0.9), MAT.wood, [0, 0.72, 0]));
  for (const [x, z] of [
    [-0.75, -0.35],
    [0.75, -0.35],
    [-0.75, 0.35],
    [0.75, 0.35],
  ]) {
    g.add(
      m(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 5), MAT.metal, [
        x,
        0.36,
        z,
      ]),
    );
  }
  return g;
}

export function makeChair(color = 0x3d5a45) {
  const g = new THREE.Group();
  const fabric = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  g.add(m(new THREE.BoxGeometry(0.56, 0.06, 0.5), fabric, [0, 0.42, 0]));
  g.add(
    m(new THREE.BoxGeometry(0.56, 0.5, 0.06), fabric, [0, 0.66, -0.22], [
      -0.18,
      0,
      0,
    ]),
  );
  for (const [x, z] of [
    [-0.24, -0.2],
    [0.24, -0.2],
    [-0.24, 0.2],
    [0.24, 0.2],
  ]) {
    g.add(
      m(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 4), MAT.metal, [
        x,
        0.21,
        z,
      ]),
    );
  }
  return g;
}

export function makeCampfire() {
  const g = new THREE.Group();
  const ringGeo: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = 0.16 + (i % 3) * 0.04;
    const geo = new THREE.DodecahedronGeometry(s, 0);
    geo.translate(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62);
    ringGeo.push(geo);
  }
  g.add(m(mergeGeometries(ringGeo)!, MAT.stone));

  const logs = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    logs.add(
      m(
        new THREE.CylinderGeometry(0.07, 0.07, 0.95, 5),
        MAT.woodDark,
        [0, 0.14, 0],
        [Math.PI / 2 - 0.25, a, 0],
      ),
    );
  }
  g.add(logs);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.85, 7, 1),
    new THREE.MeshBasicMaterial({
      color: 0xffa03a,
      transparent: true,
      opacity: 0.92,
    }),
  );
  flame.position.y = 0.55;
  flame.name = "flame";
  g.add(flame);

  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.5, 6, 1),
    new THREE.MeshBasicMaterial({ color: 0xffe08a }),
  );
  inner.position.y = 0.4;
  inner.name = "flameInner";
  g.add(inner);

  const light = new THREE.PointLight(0xff8a2b, 6, 14, 2);
  light.position.set(0, 1, 0);
  light.name = "fireLight";
  g.add(light);
  return g;
}

/* -------------------------------------------------------- Buildings */

function gableRoof(w: number, d: number, h: number, mat: THREE.Material) {
  const geo = new THREE.CylinderGeometry(
    Math.hypot(w / 2, h) * 0.72,
    Math.hypot(w / 2, h) * 0.72,
    d,
    3,
    1,
  );
  const mesh = m(geo, mat, [0, 0, 0], [Math.PI / 2, 0, Math.PI / 6]);
  mesh.scale.set(1, 1, 1);
  return mesh;
}

export function makeBuilding(kind: string, label?: string) {
  const g = new THREE.Group();

  const spec: Record<
    string,
    { w: number; d: number; h: number; wall: THREE.Material; roof: THREE.Material }
  > = {
    OFFICE: { w: 7, d: 5, h: 3, wall: MAT.wall, roof: MAT.roof },
    TOILET: { w: 4.6, d: 3, h: 2.6, wall: MAT.wall, roof: MAT.roof },
    DISHWASH: { w: 3.6, d: 2.2, h: 2.2, wall: MAT.wood, roof: MAT.roof },
    SHELTER: { w: 5, d: 5, h: 2.6, wall: MAT.wood, roof: MAT.roof },
    TRASH: { w: 1.8, d: 1.2, h: 1.3, wall: MAT.dark, roof: MAT.roof },
  };
  const s = spec[kind] ?? spec.TOILET;

  if (kind === "SHELTER") {
    // open-sided sala
    for (const [x, z] of [
      [-2.2, -2.2],
      [2.2, -2.2],
      [-2.2, 2.2],
      [2.2, 2.2],
    ]) {
      g.add(
        m(new THREE.BoxGeometry(0.22, s.h, 0.22), MAT.woodDark, [x, s.h / 2, z]),
      );
    }
    g.add(m(new THREE.BoxGeometry(5.4, 0.16, 5.4), MAT.wood, [0, 0.12, 0]));
  } else {
    g.add(m(new THREE.BoxGeometry(s.w, s.h, s.d), s.wall, [0, s.h / 2, 0]));
    if (kind === "OFFICE" || kind === "TOILET") {
      const doorMat = kind === "OFFICE" ? MAT.glass : MAT.woodDark;
      g.add(
        m(new THREE.BoxGeometry(s.w * 0.55, s.h * 0.55, 0.1), doorMat, [
          0,
          s.h * 0.42,
          s.d / 2 + 0.02,
        ]),
      );
    }
  }

  const roof = gableRoof(s.w + 1, s.d + 1, 1.4, MAT.roof);
  roof.position.y = s.h + 0.35;
  roof.scale.set((s.w + 1.2) / 4.2, 1, 1);
  g.add(roof);

  if (kind === "DISHWASH") {
    g.add(
      m(new THREE.BoxGeometry(3.2, 0.14, 0.8), MAT.metal, [0, 0.95, s.d / 2]),
    );
    for (let i = -1; i <= 1; i++) {
      g.add(
        m(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 5), MAT.metal, [
          i * 0.9,
          1.28,
          s.d / 2,
        ]),
      );
    }
  }

  if (label) {
    const sprite = makeLabel(label, {
      width: 320,
      height: 96,
      size: 40,
      bg: "#0C1B13",
      fg: "#F7F2E6",
    });
    sprite.scale.set(6.2, 1.86, 1);
    sprite.position.y = s.h + 2.6;
    sprite.userData.isLabel = true;
    g.add(sprite);
  }
  return g;
}

/* ------------------------------------------------------------- Misc */

export function makeCar(color = 0x3f5f4a) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.4,
    metalness: 0.4,
  });
  g.add(m(new THREE.BoxGeometry(4.2, 0.85, 1.9), paint, [0, 0.78, 0]));
  const cabin = m(new THREE.BoxGeometry(2.3, 0.8, 1.75), paint, [-0.2, 1.5, 0]);
  g.add(cabin);
  g.add(m(new THREE.BoxGeometry(2.18, 0.55, 1.79), MAT.glass, [-0.2, 1.52, 0]));
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
  for (const [x, z] of [
    [-1.35, 0.95],
    [1.35, 0.95],
    [-1.35, -0.95],
    [1.35, -0.95],
  ]) {
    g.add(m(wheel, MAT.dark, [x, 0.42, z], [Math.PI / 2, 0, 0]));
  }
  return g;
}

export function makeLamp() {
  const g = new THREE.Group();
  g.add(m(new THREE.CylinderGeometry(0.07, 0.11, 3.4, 6), MAT.woodDark, [0, 1.7, 0]));
  g.add(m(new THREE.SphereGeometry(0.22, 10, 8), MAT.lamp, [0, 3.5, 0]));
  g.add(
    m(new THREE.ConeGeometry(0.42, 0.35, 8), MAT.dark, [0, 3.78, 0]),
  );
  return g;
}

export function makeSign(text: string) {
  const g = new THREE.Group();
  g.add(m(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), MAT.woodDark, [0, 1.1, 0]));
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.75, 0.09),
    new THREE.MeshStandardMaterial({
      map: textTexture(text, {
        width: 384,
        height: 112,
        size: 44,
        bg: "#F0E7D2",
        fg: "#1B3727",
      }),
      roughness: 0.85,
    }),
  );
  board.position.y = 1.85;
  board.castShadow = true;
  g.add(board);
  return g;
}

export function makeViewpoint(label?: string) {
  const g = new THREE.Group();
  g.add(m(new THREE.BoxGeometry(6, 0.2, 4.4), MAT.wood, [0, 0.6, 0]));
  for (const [x, z] of [
    [-2.7, -1.9],
    [2.7, -1.9],
    [-2.7, 1.9],
    [2.7, 1.9],
  ]) {
    g.add(m(new THREE.BoxGeometry(0.22, 1.4, 0.22), MAT.woodDark, [x, 0, z]));
  }
  // railing
  for (let i = -1; i <= 1; i += 2) {
    g.add(m(new THREE.BoxGeometry(6, 0.1, 0.1), MAT.wood, [0, 1.5, i * 2.15]));
    g.add(m(new THREE.BoxGeometry(0.1, 0.1, 4.4), MAT.wood, [i * 2.95, 1.5, 0]));
  }
  for (let i = -2; i <= 2; i++) {
    g.add(m(new THREE.BoxGeometry(0.1, 0.9, 0.1), MAT.wood, [i * 1.4, 1.05, -2.15]));
    g.add(m(new THREE.BoxGeometry(0.1, 0.9, 0.1), MAT.wood, [i * 1.4, 1.05, 2.15]));
  }
  // telescope
  const tel = new THREE.Group();
  tel.add(m(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8), MAT.metal, [0, 0.55, 0]));
  tel.add(
    m(new THREE.CylinderGeometry(0.13, 0.09, 0.9, 8), MAT.dark, [0, 1.2, 0.25], [
      -0.7,
      0,
      0,
    ]),
  );
  tel.position.set(1.7, 0.7, 0);
  g.add(tel);

  if (label) {
    const sprite = makeLabel(label, {
      width: 384,
      height: 96,
      size: 38,
      bg: "#0C1B13",
      fg: "#F7F2E6",
    });
    sprite.scale.set(7, 1.75, 1);
    sprite.position.y = 3.4;
    sprite.userData.isLabel = true;
    g.add(sprite);
  }
  return g;
}

export function makeBridge(length = 18) {
  const g = new THREE.Group();
  const plank = new THREE.BoxGeometry(1.05, 0.12, 3.2);
  const n = Math.floor(length / 1.2);
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + i * 1.2 + 0.6;
    const arch = Math.sin((i / (n - 1)) * Math.PI) * 0.9;
    g.add(m(plank, MAT.wood, [x, 0.55 + arch, 0]));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i += 3) {
      const x = -length / 2 + i * 1.2 + 0.6;
      const arch = Math.sin((i / (n - 1)) * Math.PI) * 0.9;
      g.add(
        m(new THREE.BoxGeometry(0.12, 1, 0.12), MAT.woodDark, [
          x,
          1.1 + arch,
          s * 1.5,
        ]),
      );
    }
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.12, 0.12),
      MAT.woodDark,
    );
    rail.position.set(0, 1.85, s * 1.5);
    rail.castShadow = true;
    g.add(rail);
  }
  return g;
}

export function makeParking(label?: string) {
  const g = new THREE.Group();
  const pad = m(new THREE.BoxGeometry(22, 0.16, 13), MAT.asphalt, [0, 0.08, 0]);
  pad.castShadow = false;
  g.add(pad);
  const stripe = new THREE.MeshStandardMaterial({
    color: 0xe8e1cc,
    roughness: 0.9,
  });
  for (let i = -4; i <= 4; i++) {
    const s = m(new THREE.BoxGeometry(0.14, 0.04, 5), stripe, [i * 2.4, 0.18, -3.2]);
    s.castShadow = false;
    g.add(s);
  }
  if (label) {
    const sprite = makeLabel(label, {
      width: 320,
      height: 96,
      size: 40,
      bg: "#0C1B13",
      fg: "#F7F2E6",
    });
    sprite.scale.set(6, 1.8, 1);
    sprite.position.y = 3;
    sprite.userData.isLabel = true;
    g.add(sprite);
  }
  return g;
}

export function makeTrash() {
  const g = new THREE.Group();
  const colors = [0x3f6b46, 0xc0503a, 0xd8a33a];
  colors.forEach((c, i) => {
    const bin = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
    g.add(
      m(new THREE.CylinderGeometry(0.42, 0.36, 1.1, 10), bin, [
        (i - 1) * 1.05,
        0.55,
        0,
      ]),
    );
    g.add(
      m(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 10), MAT.dark, [
        (i - 1) * 1.05,
        1.15,
        0,
      ]),
    );
  });
  return g;
}
