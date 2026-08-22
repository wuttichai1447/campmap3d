import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { CampingPlot, MapObject, PlotStatus, WorldConfig } from "@/lib/types";
import {
  RIVER_WIDTH,
  ROAD_WIDTH,
  STREAM_WIDTH,
  distanceToWater,
  fbm,
  isPlantable,
  riverPath,
  rng,
  roadPaths,
  streamPaths,
  terrainHeight,
  waterSurfaceAt,
} from "@/lib/world/terrain";
import {
  MAT,
  makeBridge,
  makeBuilding,
  makeCampTable,
  makeCampfire,
  makeCar,
  makeChair,
  makeLabel,
  makeLamp,
  makeParking,
  makeSign,
  makeTent,
  makeTrash,
  makeViewpoint,
} from "@/lib/three/builders";

export type ViewMode = "orbit" | "top" | "cinematic";
export type TimeOfDay = "day" | "golden" | "night";
export type EditorTool =
  | "select"
  | "move"
  | "rotate"
  | "scale"
  | "add-plot"
  | "add-tree"
  | "add-road"
  | "add-building"
  | "delete";

export interface HoverInfo {
  plotId: string;
  x: number;
  y: number;
}

export interface CampSceneOptions {
  container: HTMLElement;
  world: WorldConfig;
  plots: CampingPlot[];
  objects: MapObject[];
  editor?: boolean;
  onHover?: (info: HoverInfo | null) => void;
  onSelect?: (plotId: string | null) => void;
  onReady?: () => void;
  onProgress?: (pct: number, label: string) => void;
  onPlotTransform?: (
    plotId: string,
    patch: { positionX?: number; positionZ?: number; rotationY?: number },
  ) => void;
  onGroundClick?: (x: number, z: number) => void;
}

const MAIN_SIZE = 280;
const FAR_SIZE = 1400;

const STATUS_HEX: Record<PlotStatus, number> = {
  AVAILABLE: 0x7ea34c,
  SELECTED: 0xe7b324,
  BOOKED: 0xc0503a,
  MAINTENANCE: 0x8c8271,
};

export class CampScene {
  private opts: CampSceneOptions;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private raf = 0;

  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private ambient!: THREE.AmbientLight;
  private skyMat!: THREE.ShaderMaterial;

  private terrain!: THREE.Mesh;
  private waterTimes: { value: number }[] = [];

  private plotGroup = new THREE.Group();
  private objectGroup = new THREE.Group();
  private decorGroup = new THREE.Group();
  private plotMeshes = new Map<string, THREE.Mesh>();
  private plotRings = new Map<string, THREE.Mesh>();
  private plotTents = new Map<string, THREE.Group>();
  private plotData = new Map<string, CampingPlot>();
  private statuses = new Map<string, PlotStatus>();
  private selected = new Set<string>();

  private pointer = new THREE.Vector2(-10, -10);
  private pointerClient = { x: 0, y: 0 };
  private raycaster = new THREE.Raycaster();
  private hovered: string | null = null;
  private pointerDownAt = { x: 0, y: 0 };
  private dragging: { plotId: string; offX: number; offZ: number } | null = null;

  private tween: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    fromT: THREE.Vector3;
    toT: THREE.Vector3;
    t: number;
    dur: number;
  } | null = null;

  private tool: EditorTool = "select";
  private timeOfDay: TimeOfDay = "day";
  private view: ViewMode = "orbit";
  private disposed = false;
  private fireLights: THREE.PointLight[] = [];
  private ro?: ResizeObserver;

  constructor(opts: CampSceneOptions) {
    this.opts = opts;
    const { container, world } = opts;
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const isMobile = w < 768;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2),
    );
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.touchAction = "none";
    this.renderer.domElement.style.display = "block";

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.5, 3000);
    this.camera.position.set(78, 62, 96);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 260;
    this.controls.target.set(4, 0, 4);
    this.controls.zoomSpeed = 0.9;
    this.controls.rotateSpeed = 0.65;

    this.scene.add(this.plotGroup, this.objectGroup, this.decorGroup);
    this.buildSky(world);
    this.buildLights();

    const steps: [string, () => void][] = [
      ["กำลังยกภูมิประเทศ", () => this.buildTerrain(world)],
      ["กำลังวางแนวเทือกเขา", () => this.buildFarTerrain(world)],
      ["กำลังปล่อยสายน้ำ", () => this.buildWater(world)],
      ["กำลังตัดถนนและทางเดิน", () => this.buildRoads(world)],
      ["กำลังปลูกป่า", () => this.scatterVegetation(world)],
      ["กำลังสร้างสิ่งอำนวยความสะดวก", () => this.buildObjects(opts.objects, world)],
      ["กำลังปักหมุดพื้นที่กางเต็นท์", () => this.buildPlots(opts.plots, world)],
    ];

    let i = 0;
    const run = () => {
      if (this.disposed) return;
      if (i < steps.length) {
        const [label, fn] = steps[i];
        opts.onProgress?.(Math.round((i / steps.length) * 100), label);
        fn();
        i++;
        requestAnimationFrame(run);
      } else {
        opts.onProgress?.(100, "พร้อมออกเดินทาง");
        this.bindEvents();
        this.animate();
        opts.onReady?.();
      }
    };
    requestAnimationFrame(run);
  }

  private buildSky(world: WorldConfig) {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color("#7FA8C4") },
        bottom: { value: new THREE.Color(world.palette.sky) },
        offset: { value: 220 },
        exponent: { value: 0.9 },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main(){
          vec4 wp = modelMatrix * vec4(position,1.0);
          vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 bottom; uniform float offset; uniform float exponent;
        varying vec3 vWorld;
        void main(){
          float h = normalize(vWorld + vec3(0.0, offset, 0.0)).y;
          float t = pow(max(h, 0.0), exponent);
          gl_FragColor = vec4(mix(bottom, top, t), 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), this.skyMat);
    sky.frustumCulled = false;
    this.scene.add(sky);
    this.scene.fog = new THREE.Fog(world.palette.fog, 190, 900);
  }

  private buildLights() {
    this.hemi = new THREE.HemisphereLight(0xdfeee0, 0x53603f, 0.75);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.28);
    this.sun = new THREE.DirectionalLight(0xfff2d8, 2.1);
    this.sun.position.set(72, 96, 46);
    this.sun.castShadow = true;
    const isMobile = this.opts.container.clientWidth < 768;
    this.sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    const c = this.sun.shadow.camera;
    c.near = 10;
    c.far = 340;
    c.left = -110;
    c.right = 110;
    c.top = 110;
    c.bottom = -110;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.045;
    this.scene.add(this.hemi, this.ambient, this.sun, this.sun.target);
  }

  /* -------------------------------------------------------- Terrain */

  private buildTerrain(world: WorldConfig) {
    const seg = this.opts.container.clientWidth < 768 ? 108 : 144;
    const geo = new THREE.PlaneGeometry(MAIN_SIZE, MAIN_SIZE, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const grass = new THREE.Color(world.palette.grass);
    const grassDark = new THREE.Color(world.palette.grassDark);
    const dirt = new THREE.Color(world.palette.dirt);
    const rock = new THREE.Color(world.palette.rock);
    const sand = new THREE.Color("#CDBB92");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z, world);
      pos.setY(i, y);

      const n = fbm(x * 0.08, z * 0.08, world.seed + 3, 3);
      tmp.copy(grass).lerp(grassDark, n * 0.85);

      const wd = distanceToWater(x, z, world);
      if (wd < RIVER_WIDTH * 2.6) tmp.lerp(sand, 1 - wd / (RIVER_WIDTH * 2.6));
      if (y > 9) tmp.lerp(rock, Math.min(1, (y - 9) / 22));
      if (y < -1.2) tmp.lerp(dirt, Math.min(1, (-1.2 - y) / 3));

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.97,
        metalness: 0,
      }),
    );
    this.terrain.receiveShadow = true;
    this.terrain.name = "terrain";
    this.scene.add(this.terrain);
  }

  private buildFarTerrain(world: WorldConfig) {
    const geo = new THREE.PlaneGeometry(FAR_SIZE, FAR_SIZE, 84, 84);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const near = new THREE.Color(world.palette.grassDark);
    const far = new THREE.Color(world.palette.fog);
    const rockC = new THREE.Color(world.palette.rock);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeight(x, z, world) - 1.2;
      pos.setY(i, y);
      const d = Math.min(1, Math.hypot(x, z) / (FAR_SIZE * 0.42));
      tmp.copy(near).lerp(rockC, Math.min(1, Math.max(0, (y - 12) / 30)));
      tmp.lerp(far, d * 0.72);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    );
    mesh.name = "far-terrain";
    this.scene.add(mesh);
  }

  /* ------------------------------------------------- Water & roads */

  private ribbon(
    path: [number, number][],
    width: number,
    yFn: (x: number, z: number) => number,
    flatCrossSection = false,
  ) {
    const verts: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < path.length; i++) {
      const [x, z] = path[i];
      const [px, pz] = path[Math.max(0, i - 1)];
      const [nx, nz] = path[Math.min(path.length - 1, i + 1)];
      const dx = nx - px;
      const dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      const ox = (-dz / len) * width * 0.5;
      const oz = (dx / len) * width * 0.5;
      const yL = flatCrossSection ? yFn(x, z) : yFn(x + ox, z + oz);
      const yR = flatCrossSection ? yFn(x, z) : yFn(x - ox, z - oz);
      verts.push(x + ox, yL, z + oz);
      verts.push(x - ox, yR, z - oz);
      const v = i / Math.max(1, path.length - 1);
      uvs.push(0, v * 12, 1, v * 12);
      if (i < path.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  private makeWaterMaterial(
    deep: string,
    shallow: string,
    flow: number,
    opacity = 0.88,
  ) {
    const uTime = { value: 0 };
    this.waterTimes.push(uTime);
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime,
        uDeep: { value: new THREE.Color(deep) },
        uShallow: { value: new THREE.Color(shallow) },
        uFlow: { value: flow },
        uOpacity: { value: opacity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorld;
        varying vec3 vView;
        varying vec3 vNormal;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorld = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vView = cameraPosition - wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform float uFlow;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vWorld;
        varying vec3 vView;
        varying vec3 vNormal;
        void main() {
          float flow = vUv.y * 22.0 - uTime * uFlow;
          float rip =
            sin(flow) * 0.5 +
            sin(vUv.x * 28.0 + uTime * 1.7) * 0.28 +
            sin((vUv.x + vUv.y) * 16.0 - uTime * 0.9) * 0.22;
          float foam = smoothstep(0.46, 0.12, abs(vUv.x - 0.5));
          vec3 col = mix(uDeep, uShallow, 0.38 + rip * 0.28);
          col = mix(col, vec3(0.93, 0.98, 0.99), foam * 0.62);
          vec3 N = normalize(vNormal + vec3(rip * 0.12, 0.0, -rip * 0.08));
          vec3 L = normalize(vec3(0.42, 0.88, 0.28));
          vec3 V = normalize(vView);
          float diff = 0.55 + 0.45 * max(dot(N, L), 0.0);
          float spec = pow(max(dot(reflect(-L, N), V), 0.0), 52.0);
          col = col * diff + vec3(0.85, 0.94, 1.0) * spec * 0.55;
          float alpha = uOpacity + foam * 0.1 + spec * 0.08;
          gl_FragColor = vec4(col, clamp(alpha, 0.55, 0.96));
        }`,
    });
  }

  private buildWater(world: WorldConfig) {
    this.waterTimes = [];
    const shoreMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#CDBB92"),
      roughness: 1,
    });
    const deep = world.palette.water;
    const shallow = "#9ED4D6";

    const addCourse = (
      path: [number, number][],
      width: number,
      flow: number,
    ) => {
      if (path.length < 2) return;
      const shore = new THREE.Mesh(
        this.ribbon(path, width * 1.55, (x, z) => terrainHeight(x, z, world) + 0.05),
        shoreMat,
      );
      shore.receiveShadow = true;
      this.decorGroup.add(shore);

      const water = new THREE.Mesh(
        this.ribbon(
          path,
          width,
          (x, z) => terrainHeight(x, z, world) + 0.34,
          true,
        ),
        this.makeWaterMaterial(deep, shallow, flow),
      );
      water.renderOrder = 2;
      this.scene.add(water);

      this.addWaterfalls(path, width, world);
    };

    addCourse(riverPath(world), RIVER_WIDTH * 2.15, 0.55);
    for (const stream of streamPaths(world)) {
      addCourse(stream, STREAM_WIDTH * 2.05, 0.95);
    }

    for (const pond of world.ponds ?? []) {
      const y = waterSurfaceAt(pond.x, pond.z, world);
      const bed = new THREE.Mesh(
        new THREE.CircleGeometry(pond.r * 1.18, 40),
        shoreMat,
      );
      bed.rotation.x = -Math.PI / 2;
      bed.position.set(pond.x, terrainHeight(pond.x, pond.z, world) + 0.04, pond.z);
      bed.receiveShadow = true;
      this.decorGroup.add(bed);

      const pondGeo = new THREE.CircleGeometry(pond.r, 48);
      const uv = pondGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i), uv.getY(i));
      }
      const pondMesh = new THREE.Mesh(
        pondGeo,
        this.makeWaterMaterial(deep, "#B7E0DC", 0.18, 0.9),
      );
      pondMesh.rotation.x = -Math.PI / 2;
      pondMesh.position.set(pond.x, y + 0.06, pond.z);
      pondMesh.renderOrder = 2;
      this.scene.add(pondMesh);
    }

    this.scatterReeds(world);
  }

  private addWaterfalls(
    path: [number, number][],
    width: number,
    world: WorldConfig,
  ) {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1];
      const [bx, bz] = path[i];
      const ha = terrainHeight(ax, az, world);
      const hb = terrainHeight(bx, bz, world);
      const drop = ha - hb;
      if (drop < 2.4) continue;

      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz) || 1;
      const mx = (ax + bx) / 2;
      const mz = (az + bz) / 2;
      const mat = this.makeWaterMaterial(
        world.palette.water,
        "#E7F7F4",
        2.4,
        0.78,
      );
      const sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(width, 6.5), drop + 0.4, 1, 6),
        mat,
      );
      sheet.position.set(mx, (ha + hb) / 2, mz);
      sheet.lookAt(mx + dx / len, (ha + hb) / 2, mz + dz / len);
      sheet.renderOrder = 3;
      this.scene.add(sheet);

      const splash = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(width, 4) * 0.28, 8, 6),
        new THREE.MeshStandardMaterial({
          color: "#F2FBFA",
          transparent: true,
          opacity: 0.55,
          roughness: 0.2,
        }),
      );
      splash.position.set(bx, hb + 0.4, bz);
      splash.scale.set(1.6, 0.45, 1.6);
      this.scene.add(splash);
    }
  }

  private scatterReeds(world: WorldConfig) {
    const rand = rng(world.seed + 404);
    const blade = new THREE.PlaneGeometry(0.18, 1.15);
    blade.translate(0, 0.55, 0);
    const b2 = blade.clone();
    b2.rotateY(Math.PI / 2.2);
    const geo = mergeGeometries([blade, b2]) as THREE.BufferGeometry;
    const count = this.opts.container.clientWidth < 768 ? 180 : 420;
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: "#3F6B3E",
        roughness: 1,
        side: THREE.DoubleSide,
      }),
      count,
    );
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const courses = [riverPath(world), ...streamPaths(world)];
    let n = 0;
    let guard = 0;
    while (n < count && guard < count * 20) {
      guard++;
      const course = courses[Math.floor(rand() * courses.length)];
      if (!course.length) continue;
      const p = course[Math.floor(rand() * course.length)];
      const side = rand() > 0.5 ? 1 : -1;
      const x = p[0] + side * (2.2 + rand() * 3.4);
      const z = p[1] + (rand() - 0.5) * 4;
      const d = distanceToWater(x, z, world);
      if (d < 0.6 || d > 5.5) continue;
      const y = terrainHeight(x, z, world);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      const s = 0.7 + rand() * 1.1;
      dummy.scale.set(s, s * (0.9 + rand() * 0.8), s);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      col.set("#3F6B3E").offsetHSL(0, 0, (rand() - 0.5) * 0.14);
      mesh.setColorAt(n, col);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    this.decorGroup.add(mesh);
  }

  private buildRoads(world: WorldConfig) {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(world.palette.dirt),
      roughness: 1,
    });
    for (const road of roadPaths(world)) {
      const geo = this.ribbon(
        road,
        ROAD_WIDTH,
        (x, z) => terrainHeight(x, z, world) + 0.09,
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.decorGroup.add(mesh);
    }
  }

  /* ----------------------------------------------------- Vegetation */

  private scatterVegetation(world: WorldConfig) {
    const rand = rng(world.seed + 991);
    const keepOut = this.opts.plots.map((p) => ({
      x: p.positionX,
      z: p.positionZ,
      r: Math.max(p.width, p.depth) * 0.9,
    }));
    keepOut.push({ x: -26, z: 82, r: 17 }, { x: 22, z: 86, r: 12 });

    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.26, 1, 6);
    trunkGeo.translate(0, 0.5, 0);

    const pineParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.ConeGeometry(1 - i * 0.24, 1.15, 7);
      cone.translate(0, 0.55 + i * 0.62, 0);
      pineParts.push(cone);
    }
    const pineGeo = mergeGeometries(pineParts) as THREE.BufferGeometry;

    const leafGeo = new THREE.IcosahedronGeometry(1, 0);
    leafGeo.scale(1, 0.86, 1);
    leafGeo.translate(0, 0.9, 0);

    const total = world.treeCount;
    const pineCount = Math.round(total * 0.55);
    const leafCount = total - pineCount;

    const trunks = new THREE.InstancedMesh(trunkGeo, MAT.woodDark, total);
    const pines = new THREE.InstancedMesh(
      pineGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.92 }),
      pineCount,
    );
    const leaves = new THREE.InstancedMesh(
      leafGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.94, flatShading: true }),
      leafCount,
    );
    for (const im of [trunks, pines, leaves]) {
      im.castShadow = true;
      im.receiveShadow = true;
    }

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let ti = 0;
    let pi = 0;
    let li = 0;
    let guard = 0;

    while (ti < total && guard < total * 16) {
      guard++;
      const x = (rand() - 0.5) * 250;
      const z = (rand() - 0.5) * 250;
      const inMeadow = Math.abs(x) < 64 && z > -76 && z < 74;
      if (inMeadow && rand() > 0.14) continue;
      if (!isPlantable(x, z, world, keepOut)) continue;
      const y = terrainHeight(x, z, world);
      if (y < -1.6) continue;

      const isPine = pi < pineCount && (rand() < 0.6 || li >= leafCount);
      const scale = (isPine ? 3.4 : 3) + rand() * (isPine ? 3.6 : 2.4);
      const rot = rand() * Math.PI * 2;

      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(scale * 0.36, scale, scale * 0.36);
      dummy.updateMatrix();
      trunks.setMatrixAt(ti, dummy.matrix);
      ti++;

      const shade =
        world.palette.foliage[Math.floor(rand() * world.palette.foliage.length)];
      col.set(shade).offsetHSL(0, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.06);

      dummy.position.set(x, y + scale * 0.62, z);
      dummy.rotation.set(0, rot, 0);
      const fs = scale * (isPine ? 0.46 : 0.5);
      dummy.scale.set(fs, fs * (isPine ? 1.35 : 1), fs);
      dummy.updateMatrix();
      if (isPine) {
        pines.setMatrixAt(pi, dummy.matrix);
        pines.setColorAt(pi, col);
        pi++;
      } else {
        leaves.setMatrixAt(li, dummy.matrix);
        leaves.setColorAt(li, col);
        li++;
      }
    }
    trunks.count = ti;
    pines.count = pi;
    leaves.count = li;
    for (const im of [trunks, pines, leaves]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    this.decorGroup.add(trunks, pines, leaves);

    /* rocks */
    const rocks = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({
        color: world.palette.rock,
        roughness: 1,
        flatShading: true,
      }),
      world.rockCount,
    );
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    let ri = 0;
    guard = 0;
    while (ri < world.rockCount && guard < world.rockCount * 24) {
      guard++;
      const x = (rand() - 0.5) * 230;
      const z = (rand() - 0.5) * 230;
      const nearWater = distanceToWater(x, z, world) < RIVER_WIDTH * 2.2;
      if (!nearWater && rand() > 0.35) continue;
      if (!nearWater && !isPlantable(x, z, world, keepOut)) continue;
      const y = terrainHeight(x, z, world);
      const s = 0.5 + rand() * 1.7;
      dummy.position.set(x, y + s * 0.3, z);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(s, s * (0.6 + rand() * 0.5), s);
      dummy.updateMatrix();
      rocks.setMatrixAt(ri, dummy.matrix);
      ri++;
    }
    rocks.count = ri;
    rocks.instanceMatrix.needsUpdate = true;
    this.decorGroup.add(rocks);

    /* grass tufts */
    const blade = new THREE.PlaneGeometry(0.5, 0.62);
    blade.translate(0, 0.31, 0);
    const b2 = blade.clone();
    b2.rotateY(Math.PI / 2.6);
    const b3 = blade.clone();
    b3.rotateY(-Math.PI / 2.6);
    const tuftGeo = mergeGeometries([blade, b2, b3]) as THREE.BufferGeometry;
    const tuftCount = this.opts.container.clientWidth < 768 ? 650 : 1400;
    const tufts = new THREE.InstancedMesh(
      tuftGeo,
      new THREE.MeshStandardMaterial({
        color: world.palette.grassDark,
        roughness: 1,
        side: THREE.DoubleSide,
      }),
      tuftCount,
    );
    let gi = 0;
    guard = 0;
    while (gi < tuftCount && guard < tuftCount * 8) {
      guard++;
      const x = (rand() - 0.5) * 170;
      const z = (rand() - 0.5) * 170;
      if (distanceToWater(x, z, world) < STREAM_WIDTH) continue;
      const y = terrainHeight(x, z, world);
      if (y < -1.4) continue;
      const s = 0.6 + rand() * 1.1;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(s, s * (0.8 + rand() * 0.8), s);
      dummy.updateMatrix();
      tufts.setMatrixAt(gi, dummy.matrix);
      col.set(world.palette.grass).offsetHSL(0, 0, (rand() - 0.5) * 0.12);
      tufts.setColorAt(gi, col);
      gi++;
    }
    tufts.count = gi;
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    this.decorGroup.add(tufts);
  }

  /* ------------------------------------------------ Authored objects */

  private buildObjects(objects: MapObject[], world: WorldConfig) {
    this.objectGroup.clear();
    this.fireLights = [];
    for (const o of objects) {
      const g = this.createObject(o, world);
      if (g) this.objectGroup.add(g);
    }
  }

  private createObject(o: MapObject, world: WorldConfig) {
    let g: THREE.Object3D | null = null;
    switch (o.type) {
      case "OFFICE":
      case "TOILET":
      case "DISHWASH":
      case "SHELTER":
        g = makeBuilding(o.type, o.label);
        break;
      case "TRASH":
        g = makeTrash();
        break;
      case "PARKING":
        g = makeParking(o.label);
        break;
      case "VIEWPOINT":
        g = makeViewpoint(o.label);
        break;
      case "BRIDGE":
        g = makeBridge(RIVER_WIDTH * 3.4);
        break;
      case "SIGN":
        g = makeSign(o.label ?? "CampMap");
        break;
      case "LAMP":
        g = makeLamp();
        break;
      case "CAR":
        g = makeCar(
          [0x3f5f4a, 0x8b6340, 0x4a5b6b][Math.abs(Math.round(o.positionX)) % 3],
        );
        break;
      case "FIREPIT": {
        g = makeCampfire();
        const l = g.getObjectByName("fireLight") as THREE.PointLight | undefined;
        if (l) this.fireLights.push(l);
        break;
      }
      case "TREE":
      case "PINE": {
        const grp = new THREE.Group();
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.3, 3.2, 6),
          MAT.woodDark,
        );
        trunk.position.y = 1.6;
        trunk.castShadow = true;
        const crown = new THREE.Mesh(
          o.type === "PINE"
            ? new THREE.ConeGeometry(1.9, 4.8, 7)
            : new THREE.IcosahedronGeometry(1.9, 0),
          new THREE.MeshStandardMaterial({
            color: world.palette.foliage[1],
            flatShading: true,
            roughness: 0.95,
          }),
        );
        crown.position.y = o.type === "PINE" ? 5 : 4.2;
        crown.castShadow = true;
        grp.add(trunk, crown);
        g = grp;
        break;
      }
      default:
        g = null;
    }
    if (!g) return null;
    const y =
      o.type === "BRIDGE"
        ? waterSurfaceAt(o.positionX, o.positionZ, world) + 0.45
        : terrainHeight(o.positionX, o.positionZ, world);
    g.position.set(o.positionX, y, o.positionZ);
    g.rotation.y = o.rotationY;
    g.scale.setScalar(o.scale);
    g.userData = { objectId: o.id, type: o.type };
    return g;
  }

  /* ---------------------------------------------------------- Plots */

  private buildPlots(plots: CampingPlot[], world: WorldConfig) {
    this.plotGroup.clear();
    this.plotMeshes.clear();
    this.plotRings.clear();
    this.plotTents.clear();
    this.plotData.clear();

    for (const p of plots) {
      this.plotData.set(p.id, p);
      if (!this.statuses.has(p.id)) this.statuses.set(p.id, p.status);
      const status = this.statuses.get(p.id) ?? p.status;
      const y = terrainHeight(p.positionX, p.positionZ, world);

      const group = new THREE.Group();
      group.position.set(p.positionX, y, p.positionZ);
      group.rotation.y = p.rotationY;

      const padGeo = new THREE.BoxGeometry(p.width, 0.34, p.depth);
      const pad = new THREE.Mesh(
        padGeo,
        new THREE.MeshStandardMaterial({
          color: STATUS_HEX[status],
          roughness: 0.72,
          transparent: true,
          opacity: 0.66,
          emissive: new THREE.Color(STATUS_HEX[status]),
          emissiveIntensity: 0.12,
        }),
      );
      pad.position.y = 0.12;
      pad.receiveShadow = true;
      pad.userData = { plotId: p.id };
      group.add(pad);
      this.plotMeshes.set(p.id, pad);

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(padGeo),
        new THREE.LineBasicMaterial({
          color: 0xf7f2e6,
          transparent: true,
          opacity: 0.72,
        }),
      );
      edges.position.y = 0.12;
      group.add(edges);

      const stake = new THREE.CylinderGeometry(0.06, 0.06, 0.7, 5);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const st = new THREE.Mesh(stake, MAT.woodDark);
          st.position.set((sx * p.width) / 2, 0.35, (sz * p.depth) / 2);
          st.castShadow = true;
          group.add(st);
        }
      }

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(
          Math.max(p.width, p.depth) * 0.62,
          Math.max(p.width, p.depth) * 0.72,
          40,
        ),
        new THREE.MeshBasicMaterial({
          color: 0xe7b324,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.34;
      group.add(ring);
      this.plotRings.set(p.id, ring);

      const label = makeLabel(p.name, {
        width: 220,
        height: 116,
        size: 58,
        bg: "#0C1B13",
        fg: "#F7F2E6",
      });
      label.scale.set(3.1, 1.64, 1);
      label.position.y = 3.4;
      label.userData.isPlotLabel = true;
      group.add(label);

      if (status === "BOOKED") {
        const tent = makeTent(0xc98a63, 0x2f4a36);
        tent.position.set(-p.width * 0.13, 0.24, 0);
        tent.rotation.y = Math.PI / 2;
        tent.scale.setScalar(0.9);
        group.add(tent);
        const table = makeCampTable();
        table.position.set(p.width * 0.27, 0.24, -1.5);
        group.add(table);
        const chair = makeChair();
        chair.position.set(p.width * 0.27, 0.24, 0.6);
        chair.rotation.y = Math.PI * 0.9;
        group.add(chair);
      }

      this.plotGroup.add(group);
    }
  }

  /* --------------------------------------------------------- Events */

  private bindEvents() {
    const el = this.renderer.domElement;
    el.addEventListener("pointermove", this.onPointerMove);
    el.addEventListener("pointerdown", this.onPointerDown);
    el.addEventListener("pointerup", this.onPointerUp);
    el.addEventListener("pointerleave", this.onPointerLeave);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.opts.container);
  }

  private onPointerMove = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerClient = { x: e.clientX - rect.left, y: e.clientY - rect.top };

    if (this.dragging) {
      const hit = this.groundPoint();
      const p = this.plotData.get(this.dragging.plotId);
      const g = this.plotMeshes.get(this.dragging.plotId)?.parent;
      if (hit && p && g) {
        const nx = hit.x + this.dragging.offX;
        const nz = hit.z + this.dragging.offZ;
        p.positionX = nx;
        p.positionZ = nz;
        g.position.set(nx, terrainHeight(nx, nz, this.opts.world), nz);
      }
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownAt = { x: e.clientX, y: e.clientY };
    if (!this.opts.editor) return;
    if (this.tool === "move" && this.hovered) {
      const hit = this.groundPoint();
      const p = this.plotData.get(this.hovered);
      if (hit && p) {
        this.dragging = {
          plotId: this.hovered,
          offX: p.positionX - hit.x,
          offZ: p.positionZ - hit.z,
        };
        this.controls.enabled = false;
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.dragging) {
      const p = this.plotData.get(this.dragging.plotId);
      if (p)
        this.opts.onPlotTransform?.(p.id, {
          positionX: p.positionX,
          positionZ: p.positionZ,
        });
      this.dragging = null;
      this.controls.enabled = true;
      return;
    }
    const moved =
      Math.hypot(
        e.clientX - this.pointerDownAt.x,
        e.clientY - this.pointerDownAt.y,
      ) > 6;
    if (moved) return;

    if (this.hovered) {
      this.opts.onSelect?.(this.hovered);
      return;
    }
    const g = this.groundPoint();
    if (g && this.opts.editor && this.tool.startsWith("add")) {
      this.opts.onGroundClick?.(g.x, g.z);
    } else {
      this.opts.onSelect?.(null);
    }
  };

  private onPointerLeave = () => {
    this.pointer.set(-10, -10);
    if (this.hovered) {
      this.setHover(null);
      this.opts.onHover?.(null);
    }
  };

  private groundPoint() {
    if (!this.terrain) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.terrain, false);
    return hits.length ? hits[0].point : null;
  }

  private setHover(id: string | null) {
    if (this.hovered === id) return;
    const prev = this.hovered;
    this.hovered = id;
    if (prev) this.applyPlotVisual(prev);
    if (id) this.applyPlotVisual(id);
    this.renderer.domElement.style.cursor = id
      ? "pointer"
      : this.tool === "select"
        ? "grab"
        : "crosshair";
  }

  private applyPlotVisual(id: string) {
    const mesh = this.plotMeshes.get(id);
    if (!mesh) return;
    const isSel = this.selected.has(id);
    const status: PlotStatus = isSel
      ? "SELECTED"
      : (this.statuses.get(id) ?? "AVAILABLE");
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const hex = STATUS_HEX[status];
    mat.color.setHex(hex);
    mat.emissive.setHex(hex);
    const isHover = this.hovered === id;
    mat.emissiveIntensity = isSel ? 0.62 : isHover ? 0.4 : 0.12;
    mat.opacity = isSel ? 0.92 : isHover ? 0.86 : 0.66;
    mesh.scale.y = isSel ? 1.7 : isHover ? 1.32 : 1;
    const ring = this.plotRings.get(id);
    if (ring)
      (ring.material as THREE.MeshBasicMaterial).opacity = isSel ? 0.85 : 0;
  }

  /* ----------------------------------------------------- Public API */

  setStatuses(map: Record<string, PlotStatus>) {
    for (const [id, st] of Object.entries(map)) this.statuses.set(id, st);
    for (const id of this.plotMeshes.keys()) this.applyPlotVisual(id);
  }

  setSelected(ids: string[]) {
    const next = new Set(ids);
    const changed = new Set<string>([...this.selected, ...next]);
    this.selected = next;
    for (const id of changed) {
      this.applyPlotVisual(id);
      const group = this.plotMeshes.get(id)?.parent;
      if (!group) continue;
      const existing = this.plotTents.get(id);
      if (next.has(id) && !existing) {
        const tent = makeTent(0xe7b324, 0x8e5231);
        tent.position.set(0, 0.28, 0);
        tent.rotation.y = Math.PI / 2;
        tent.scale.setScalar(0.001);
        tent.userData.spawn = 0;
        group.add(tent);
        this.plotTents.set(id, tent);
      } else if (!next.has(id) && existing) {
        existing.removeFromParent();
        this.plotTents.delete(id);
      }
    }
  }

  focusPlot(plotId: string) {
    const p = this.plotData.get(plotId);
    if (!p) return;
    const y = terrainHeight(p.positionX, p.positionZ, this.opts.world);
    const target = new THREE.Vector3(p.positionX, y + 1, p.positionZ);
    const dir = new THREE.Vector3(0.75, 0.62, 0.9).normalize();
    this.flyTo(target.clone().add(dir.multiplyScalar(32)), target, 1.15);
  }

  flyTo(pos: THREE.Vector3, target: THREE.Vector3, dur = 1.2) {
    this.tween = {
      from: this.camera.position.clone(),
      to: pos,
      fromT: this.controls.target.clone(),
      toT: target,
      t: 0,
      dur,
    };
  }

  setView(mode: ViewMode) {
    this.view = mode;
    if (mode === "top") {
      this.flyTo(new THREE.Vector3(6, 172, 26), new THREE.Vector3(6, 0, 8), 1);
    } else if (mode === "cinematic") {
      this.flyTo(
        new THREE.Vector3(-96, 28, 78),
        new THREE.Vector3(0, 4, 0),
        1.4,
      );
    } else {
      this.flyTo(new THREE.Vector3(78, 62, 96), new THREE.Vector3(4, 0, 4), 1.1);
    }
  }

  getView() {
    return this.view;
  }

  setTimeOfDay(t: TimeOfDay) {
    this.timeOfDay = t;
    const presets = {
      day: {
        sun: 2.1,
        sunColor: 0xfff2d8,
        hemi: 0.75,
        amb: 0.28,
        top: "#7FA8C4",
        bottom: this.opts.world.palette.sky,
        fog: this.opts.world.palette.fog,
        pos: [72, 96, 46],
        exposure: 1.05,
      },
      golden: {
        sun: 2.5,
        sunColor: 0xffab5e,
        hemi: 0.5,
        amb: 0.22,
        top: "#D98F52",
        bottom: "#F6DCAE",
        fog: "#E7C79E",
        pos: [-96, 24, 40],
        exposure: 1.0,
      },
      night: {
        sun: 0.3,
        sunColor: 0x9fb6d8,
        hemi: 0.16,
        amb: 0.1,
        top: "#08111F",
        bottom: "#1B2E42",
        fog: "#152436",
        pos: [-48, 70, -70],
        exposure: 1.3,
      },
    };
    const cfg = presets[t];
    this.sun.intensity = cfg.sun;
    this.sun.color.setHex(cfg.sunColor);
    this.sun.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    this.hemi.intensity = cfg.hemi;
    this.ambient.intensity = cfg.amb;
    this.skyMat.uniforms.top.value.set(cfg.top);
    this.skyMat.uniforms.bottom.value.set(cfg.bottom);
    (this.scene.fog as THREE.Fog).color.set(cfg.fog);
    this.renderer.toneMappingExposure = cfg.exposure;
    MAT.lamp.emissiveIntensity = t === "night" ? 2.6 : 0.6;
    for (const l of this.fireLights) l.intensity = t === "night" ? 16 : 6;
  }

  getTimeOfDay() {
    return this.timeOfDay;
  }

  setLabelsVisible(v: boolean) {
    this.plotGroup.traverse((o) => {
      if (o.userData?.isPlotLabel) o.visible = v;
    });
    this.objectGroup.traverse((o) => {
      if (o.userData?.isLabel) o.visible = v;
    });
  }

  setTool(tool: EditorTool) {
    this.tool = tool;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor =
      tool === "select"
        ? "grab"
        : tool === "delete"
          ? "not-allowed"
          : "crosshair";
  }

  syncPlots(plots: CampingPlot[]) {
    this.statuses = new Map(plots.map((p) => [p.id, p.status]));
    this.buildPlots(plots, this.opts.world);
    this.opts.plots = plots;
    const keep = [...this.selected].filter((id) => this.plotMeshes.has(id));
    this.selected = new Set();
    this.setSelected(keep);
  }

  syncObjects(objects: MapObject[]) {
    this.buildObjects(objects, this.opts.world);
    this.opts.objects = objects;
    this.setTimeOfDay(this.timeOfDay);
  }

  rotatePlot(id: string, delta: number) {
    const p = this.plotData.get(id);
    const g = this.plotMeshes.get(id)?.parent;
    if (!p || !g) return;
    p.rotationY += delta;
    g.rotation.y = p.rotationY;
    this.opts.onPlotTransform?.(id, { rotationY: p.rotationY });
  }

  heightAt(x: number, z: number) {
    return terrainHeight(x, z, this.opts.world);
  }

  /* ----------------------------------------------------------- Loop */

  private resize() {
    const w = this.opts.container.clientWidth;
    const h = this.opts.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    if (this.tween) {
      this.tween.t += dt;
      const k = Math.min(1, this.tween.t / this.tween.dur);
      const e = 1 - (1 - k) ** 3;
      this.camera.position.lerpVectors(this.tween.from, this.tween.to, e);
      this.controls.target.lerpVectors(this.tween.fromT, this.tween.toT, e);
      if (k >= 1) this.tween = null;
    }

    if (!this.dragging && this.pointer.x > -5) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(
        [...this.plotMeshes.values()],
        false,
      );
      const id = hits.length ? (hits[0].object.userData.plotId as string) : null;
      if (id !== this.hovered) {
        this.setHover(id);
        this.opts.onHover?.(
          id
            ? { plotId: id, x: this.pointerClient.x, y: this.pointerClient.y }
            : null,
        );
      } else if (id) {
        this.opts.onHover?.({
          plotId: id,
          x: this.pointerClient.x,
          y: this.pointerClient.y,
        });
      }
    }

    for (const u of this.waterTimes) u.value = t;

    for (const l of this.fireLights) {
      l.intensity =
        (this.timeOfDay === "night" ? 16 : 6) *
        (0.82 + Math.sin(t * 11 + l.id) * 0.1 + Math.sin(t * 23) * 0.06);
    }
    this.objectGroup.traverse((o) => {
      if (o.name === "flame") {
        o.scale.y = 1 + Math.sin(t * 9) * 0.16;
        o.scale.x = 1 + Math.cos(t * 13) * 0.08;
        o.scale.z = o.scale.x;
      }
    });

    for (const [id, ring] of this.plotRings) {
      if (!this.selected.has(id)) continue;
      const s = 1 + Math.sin(t * 3.4) * 0.06;
      ring.scale.set(s, s, 1);
      (ring.material as THREE.MeshBasicMaterial).opacity =
        0.55 + Math.sin(t * 3.4) * 0.25;
    }
    for (const tent of this.plotTents.values()) {
      const spawn = Math.min(1, ((tent.userData.spawn as number) ?? 0) + dt * 2.6);
      tent.userData.spawn = spawn;
      const e = 1 - (1 - spawn) ** 4;
      tent.scale.setScalar(0.001 + e * 0.95);
      tent.position.y = 0.28 + (1 - e) * 3;
      tent.rotation.y = Math.PI / 2 + (1 - e) * 1.2;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener("pointermove", this.onPointerMove);
    el.removeEventListener("pointerdown", this.onPointerDown);
    el.removeEventListener("pointerup", this.onPointerUp);
    el.removeEventListener("pointerleave", this.onPointerLeave);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
    this.renderer.dispose();
    el.remove();
  }
}
