import type {
  AmenityKey,
  CampingPlot,
  CampingSite,
  MapObject,
  MapObjectType,
  PlotStatus,
  Review,
  TerrainType,
  ViewType,
  WorldConfig,
} from "@/lib/types";
import { rng, sceneToGeo, terrainHeight } from "@/lib/world/terrain";

/* =========================================================================
 *  Demo seed data. Authored objects (buildings, signs, lamps, bridge…) are
 *  stored as MapObjects; grass / trees / rocks are scattered procedurally in
 *  the renderer from `world.seed` so the payload stays tiny.
 * ========================================================================= */

type Palette = WorldConfig["palette"];

const PALETTES: Record<string, Palette> = {
  highland: {
    grass: "#7C9A52",
    grassDark: "#4E6B39",
    dirt: "#A9855C",
    rock: "#8B8578",
    water: "#4E8C93",
    foliage: ["#2F5D3A", "#3C7145", "#4E8451", "#265034"],
    sky: "#CFE0D4",
    fog: "#C7D8CB",
  },
  riverine: {
    grass: "#87A455",
    grassDark: "#55743C",
    dirt: "#BC9868",
    rock: "#948C7C",
    water: "#3F8A94",
    foliage: ["#33663D", "#427A46", "#568D53", "#2A5836"],
    sky: "#D8E4D6",
    fog: "#CFDCCE",
  },
  deepforest: {
    grass: "#6C8F4B",
    grassDark: "#405C33",
    dirt: "#9C7B54",
    rock: "#7E7A6E",
    water: "#417F86",
    foliage: ["#234B2C", "#2E5C35", "#3B6E3F", "#1C4026"],
    sky: "#C6D6C7",
    fog: "#BCCFBE",
  },
};

function hydrology(kind: keyof typeof PALETTES): Pick<
  WorldConfig,
  "river" | "streams" | "ponds"
> {
  if (kind === "riverine") {
    return {
      river: [
        [-58, -240],
        [-42, -160],
        [-62, -96],
        [-40, -48],
        [-56, -6],
        [-38, 36],
        [-54, 78],
        [-36, 122],
        [-50, 186],
        [-28, 250],
      ],
      streams: [
        [
          [108, -130],
          [78, -82],
          [48, -44],
          [18, -16],
          [-10, 6],
          [-38, 36],
        ],
        [
          [24, 118],
          [6, 86],
          [-16, 62],
          [-36, 122],
        ],
        [
          [-8, -120],
          [-18, -78],
          [-28, -40],
          [-40, -48],
        ],
      ],
      ponds: [],
    };
  }
  if (kind === "deepforest") {
    return {
      river: [
        [-72, -230],
        [-50, -150],
        [-68, -88],
        [-46, -36],
        [-64, 12],
        [-44, 58],
        [-62, 108],
        [-40, 168],
        [-56, 236],
      ],
      streams: [
        [
          [92, -88],
          [60, -48],
          [28, -12],
          [-4, 16],
          [-46, -36],
        ],
        [
          [52, 92],
          [24, 64],
          [-2, 44],
          [-44, 58],
        ],
      ],
      ponds: [{ x: 32, z: 6, r: 15 }],
    };
  }
  return {
    river: [
      [-46, -250],
      [-30, -168],
      [-52, -102],
      [-34, -48],
      [-56, -4],
      [-38, 40],
      [-54, 88],
      [-32, 140],
      [-48, 198],
      [-26, 252],
    ],
    streams: [
      [
        [112, -140],
        [82, -92],
        [52, -52],
        [20, -22],
        [-12, 2],
        [-38, 40],
      ],
      [
        [10, -108],
        [-8, -72],
        [-22, -38],
        [-34, -48],
      ],
    ],
    ponds: [],
  };
}

function makeWorld(
  seed: number,
  kind: keyof typeof PALETTES,
  opts: Partial<WorldConfig> = {},
): WorldConfig {
  return {
    seed,
    amplitude: 5.5,
    palette: PALETTES[kind],
    treeCount: 420,
    rockCount: 90,
    ...hydrology(kind),
    roads: [
      [
        [6, 104],
        [8, 70],
        [-4, 40],
        [-6, 4],
        [4, -34],
        [2, -72],
      ],
      [
        [-6, 4],
        [26, 0],
        [56, -8],
        [78, -22],
      ],
      [
        [4, -34],
        [-24, -40],
        [-46, -30],
      ],
    ],
    mountains: [
      { x: -30, z: -140, r: 130, h: 62 },
      { x: 90, z: -120, r: 110, h: 48 },
      { x: 150, z: 10, r: 120, h: 40 },
      { x: -160, z: 40, r: 110, h: 34 },
      { x: 40, z: 165, r: 120, h: 30 },
    ],
    ...opts,
  };
}

const ZONE_META: {
  zone: string;
  z: number;
  view: ViewType;
  terrain: TerrainType;
  label: string;
}[] = [
  { zone: "A", z: -52, view: "MOUNTAIN", terrain: "GRASS", label: "ริมสันเขา" },
  { zone: "B", z: -18, view: "VALLEY", terrain: "GRASS", label: "ทุ่งกลาง" },
  { zone: "C", z: 16, view: "RIVER", terrain: "GRAVEL", label: "ริมน้ำ" },
  { zone: "D", z: 50, view: "FOREST", terrain: "WOOD_DECK", label: "ใต้ร่มไม้" },
];

const PLOT_X = [-30, -15, 0, 15, 30, 45];

function buildPlots(site: {
  id: string;
  world: WorldConfig;
  latitude: number;
  longitude: number;
  basePrice: number;
  seedOffset: number;
}): CampingPlot[] {
  const rand = rng(site.world.seed + site.seedOffset);
  const plots: CampingPlot[] = [];

  for (const meta of ZONE_META) {
    PLOT_X.forEach((baseX, i) => {
      const idx = i + 1;
      const x = baseX + (rand() - 0.5) * 4;
      const z = meta.z + (rand() - 0.5) * 6;
      const y = terrainHeight(x, z, site.world);
      const width = 8 + Math.round(rand() * 2) * 2; // 8,10,12
      const depth = 10;
      const rotationY = (rand() - 0.5) * 0.5;

      const r = rand();
      let status: PlotStatus = "AVAILABLE";
      if (r > 0.92) status = "MAINTENANCE";

      const premium =
        meta.view === "MOUNTAIN" ? 250 : meta.view === "RIVER" ? 180 : 0;
      const sizeBonus = (width - 8) * 40;
      const price =
        Math.round((site.basePrice + premium + sizeBonus + rand() * 100) / 50) *
        50;

      const amenities: AmenityKey[] = ["firepit", "toilet"];
      if (rand() > 0.35) amenities.push("electricity");
      if (rand() > 0.6) amenities.push("shelter");
      if (meta.view === "RIVER") amenities.push("river");
      if (meta.view === "MOUNTAIN") amenities.push("mountain");
      if (rand() > 0.7) amenities.push("wifi");

      const hw = width / 2;
      const hd = depth / 2;
      const corners: [number, number][] = [
        [x - hw, z - hd],
        [x + hw, z - hd],
        [x + hw, z + hd],
        [x - hw, z + hd],
      ];
      const polygon = corners.map(([cx, cz]) => {
        const c = Math.cos(rotationY);
        const s = Math.sin(rotationY);
        const dx = cx - x;
        const dz = cz - z;
        return sceneToGeo(
          x + dx * c - dz * s,
          z + dx * s + dz * c,
          site.latitude,
          site.longitude,
        );
      });

      const [lng, lat] = sceneToGeo(x, z, site.latitude, site.longitude);

      plots.push({
        id: `${site.id}-${meta.zone}${String(idx).padStart(2, "0")}`,
        campingSiteId: site.id,
        name: `${meta.zone}${String(idx).padStart(2, "0")}`,
        zone: meta.zone,
        latitude: lat,
        longitude: lng,
        positionX: x,
        positionY: y,
        positionZ: z,
        rotationY,
        width,
        depth,
        price,
        capacity: width >= 12 ? 6 : width >= 10 ? 4 : 2,
        tentCapacity: width >= 12 ? 3 : width >= 10 ? 2 : 2,
        status,
        terrainType: meta.terrain,
        viewType: meta.view,
        amenities,
        polygon,
      });
    });
  }
  return plots;
}

function obj(
  siteId: string,
  type: MapObjectType,
  x: number,
  z: number,
  rotationY = 0,
  scale = 1,
  label?: string,
): MapObject {
  return {
    id: `${siteId}-${type}-${Math.round(x)}-${Math.round(z)}`,
    campingSiteId: siteId,
    type,
    label,
    positionX: x,
    positionZ: z,
    rotationY,
    scale,
  };
}

function buildMapObjects(siteId: string, world: WorldConfig): MapObject[] {
  const items: MapObject[] = [
    obj(siteId, "OFFICE", 22, 86, -0.25, 1, "อาคารต้อนรับ / เช็คอิน"),
    obj(siteId, "PARKING", -26, 82, 0.1, 1, "ลานจอดรถ"),
    obj(siteId, "TOILET", -20, -34, 0.2, 1, "ห้องน้ำโซน A"),
    obj(siteId, "TOILET", 30, 30, -0.3, 1, "ห้องน้ำโซน C"),
    obj(siteId, "DISHWASH", -12, 34, 0, 1, "จุดล้างจาน"),
    obj(siteId, "TRASH", 18, 60, 0, 1, "จุดทิ้งขยะ"),
    obj(siteId, "SHELTER", 44, 20, 0.4, 1.1, "ศาลาริมน้ำ"),
    obj(siteId, "VIEWPOINT", -44, -66, 0.9, 1, "จุดชมวิวทะเลหมอก"),
    obj(siteId, "BRIDGE", world.river[4]?.[0] ?? -52, world.river[4]?.[1] ?? 12, 0, 1, "สะพานข้ามลำธาร"),
    obj(siteId, "SIGN", 4, 74, 0.1, 1, "CampMap 3D"),
    obj(siteId, "SIGN", -2, 26, -0.2, 0.9, "โซน C ริมน้ำ"),
    obj(siteId, "SIGN", 2, -28, 0.15, 0.9, "โซน A สันเขา"),
    obj(siteId, "FIREPIT", 8, 4, 0, 1.2, "แคมป์ไฟกลาง"),
    obj(siteId, "CAR", -30, 78, 0.35, 1),
    obj(siteId, "CAR", -22, 86, 0.1, 1),
    obj(siteId, "CAR", -34, 88, -0.2, 1),
  ];
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const road = world.roads[0];
    const p = road[Math.min(road.length - 1, Math.floor(t * road.length))];
    items.push(
      obj(siteId, "LAMP", p[0] + (i % 2 === 0 ? 5 : -5), p[1] - i * 2, 0, 1),
    );
  }
  return items;
}

/* ---------------------------------------------------------------- Sites */

interface SiteSeed {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  tagline: string;
  description: string;
  province: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  elevation: number;
  rating: number;
  reviewCount: number;
  basePrice: number;
  images: string[];
  amenities: AmenityKey[];
  kind: keyof typeof PALETTES;
  seed: number;
}

const U = (id: string, w = 1400) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const SEEDS: SiteSeed[] = [
  {
    id: "mountain-camp",
    slug: "mountain-camp",
    name: "ม่อนดอยแคมป์",
    nameEn: "Mountain Camp",
    tagline: "ทะเลหมอกยามเช้าที่ระดับ 1,240 เมตร",
    description:
      "ลานกางเต็นท์บนสันเขาทางเหนือของเชียงใหม่ มองเห็นทิวเขาสลับซับซ้อนแบบพาโนรามา 180 องศา ตื่นเช้ามาเจอทะเลหมอกเต็มหุบเขา พื้นที่แบ่งเป็น 4 โซนตามระดับความสูง มีจุดชมวิวส่วนตัวและลานก่อไฟทุกแปลง",
    province: "เชียงใหม่",
    district: "แม่ริม",
    address: "หมู่ 4 ต.โป่งแยง อ.แม่ริม จ.เชียงใหม่ 50180",
    latitude: 18.9012,
    longitude: 98.8442,
    distanceKm: 712,
    elevation: 1240,
    rating: 4.9,
    reviewCount: 328,
    basePrice: 800,
    images: [
      U("1784813488858-28d2a23d79b1"),
      U("1746429371733-f557e89e85ed"),
      U("1470071459604-3b5ec3a7fe05"),
      U("1445308394109-4ec2920981b1"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "wifi",
      "restaurant",
      "viewpoint",
      "mountain",
      "parking",
      "firepit",
      "store",
      "dishwash",
      "petFriendly",
    ],
    kind: "highland",
    seed: 1337,
  },
  {
    id: "river-camp",
    slug: "river-camp",
    name: "สายธารแคมป์",
    nameEn: "River Camp",
    tagline: "นอนฟังเสียงน้ำไหลข้างเต็นท์",
    description:
      "แคมป์ริมลำธารน้ำใสในกาญจนบุรี พื้นที่ราบเรียบใต้ร่มไม้ใหญ่ เหมาะกับครอบครัวและมือใหม่ มีสะพานไม้ข้ามลำธารไปยังโซน C ที่ติดน้ำมากที่สุด เล่นน้ำได้ตลอดปี",
    province: "กาญจนบุรี",
    district: "ไทรโยค",
    address: "ต.ท่าเสา อ.ไทรโยค จ.กาญจนบุรี 71150",
    latitude: 14.2183,
    longitude: 99.0538,
    distanceKm: 186,
    elevation: 180,
    rating: 4.7,
    reviewCount: 512,
    basePrice: 650,
    images: [
      U("1504280390367-361c6d9f38f4"),
      U("1523987355523-c7b5b0dd90a7"),
      U("1533873984035-25970ab07461"),
      U("1508873696983-2dfd5898f08b"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "restaurant",
      "river",
      "parking",
      "firepit",
      "dishwash",
      "petFriendly",
      "shelter",
    ],
    kind: "riverine",
    seed: 4242,
  },
  {
    id: "forest-camp",
    slug: "forest-camp",
    name: "ป่าใหญ่แคมป์",
    nameEn: "Forest Camp",
    tagline: "ป่าดิบชื้นใกล้กรุงเทพฯ แค่ 2 ชั่วโมง",
    description:
      "ลานกางเต็นท์ในป่าดิบชื้นเชิงเขาใหญ่ ร่มรื่นตลอดวัน อากาศเย็นสบาย มีเส้นทางเดินป่าระยะสั้นและน้ำตกเล็กๆ ห่างจากแคมป์เพียง 600 เมตร เหมาะกับสายชิลล์ที่อยากหนีเมืองแบบเร็วที่สุด",
    province: "นครนายก",
    district: "เมืองนครนายก",
    address: "ต.หินตั้ง อ.เมือง จ.นครนายก 26000",
    latitude: 14.3312,
    longitude: 101.2231,
    distanceKm: 106,
    elevation: 320,
    rating: 4.6,
    reviewCount: 274,
    basePrice: 550,
    images: [
      U("1441974231531-c6227db76b6e"),
      U("1478131143081-80f7f84ca84d"),
      U("1510312305653-8ed496efae75"),
      U("1487730116645-74489c95b41b"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "wifi",
      "river",
      "parking",
      "firepit",
      "dishwash",
      "shelter",
      "store",
    ],
    kind: "deepforest",
    seed: 909,
  },
  {
    id: "pine-valley",
    slug: "pine-valley",
    name: "หุบสนแคมป์",
    nameEn: "Pine Valley Camp",
    tagline: "ดงสนสามใบและลมหนาวจากภูเรือ",
    description:
      "แคมป์กลางดงสนที่จังหวัดเลย พื้นที่ลาดเอียงเล็กน้อยมองเห็นหุบเขากว้าง ฤดูหนาวอุณหภูมิลงถึง 6 องศา มีจุดชงกาแฟและร้านอาหารเปิดถึงเที่ยงคืน",
    province: "เลย",
    district: "ภูเรือ",
    address: "ต.หนองบัว อ.ภูเรือ จ.เลย 42160",
    latitude: 17.4658,
    longitude: 101.3521,
    distanceKm: 521,
    elevation: 980,
    rating: 4.8,
    reviewCount: 189,
    basePrice: 700,
    images: [
      U("1571863533956-01c88e79957e"),
      U("1496545672447-f699b503d270"),
      U("1517824806704-9040b037703b"),
      U("1441974231531-c6227db76b6e"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "restaurant",
      "viewpoint",
      "mountain",
      "parking",
      "firepit",
      "store",
    ],
    kind: "highland",
    seed: 2025,
  },
  {
    id: "mist-ridge",
    slug: "mist-ridge",
    name: "สันหมอกแคมป์",
    nameEn: "Mist Ridge Camp",
    tagline: "สันเขาเพชรบูรณ์ที่หมอกลอยผ่านเต็นท์",
    description:
      "แคมป์บนสันเขาแคบๆ ของเขาค้อ มองเห็นพระอาทิตย์ขึ้นและตกจากจุดเดียวกัน ทุกแปลงหันหน้าออกหุบเขา มีบริการเช่าอุปกรณ์แคมป์ครบชุด",
    province: "เพชรบูรณ์",
    district: "เขาค้อ",
    address: "ต.สะเดาะพง อ.เขาค้อ จ.เพชรบูรณ์ 67270",
    latitude: 16.6591,
    longitude: 100.9968,
    distanceKm: 394,
    elevation: 1120,
    rating: 4.9,
    reviewCount: 431,
    basePrice: 900,
    images: [
      U("1563299796-17596ed6b017"),
      U("1470071459604-3b5ec3a7fe05"),
      U("1784813488858-28d2a23d79b1"),
      U("1746429371733-f557e89e85ed"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "wifi",
      "restaurant",
      "viewpoint",
      "mountain",
      "parking",
      "firepit",
      "shelter",
      "petFriendly",
    ],
    kind: "highland",
    seed: 777,
  },
  {
    id: "lakeside-camp",
    slug: "lakeside-camp",
    name: "ริมเลแคมป์",
    nameEn: "Lakeside Camp",
    tagline: "อ่างเก็บน้ำสีมรกตกับพายคายัค",
    description:
      "แคมป์ริมอ่างเก็บน้ำในราชบุรี น้ำนิ่งใสสะท้อนภูเขา มีคายัคและ SUP ให้เช่า พื้นที่โซน C ลงน้ำได้โดยตรง เหมาะกับกลุ่มเพื่อนและงานเลี้ยงเล็กๆ",
    province: "ราชบุรี",
    district: "สวนผึ้ง",
    address: "ต.ตะนาวศรี อ.สวนผึ้ง จ.ราชบุรี 70180",
    latitude: 13.5442,
    longitude: 99.322,
    distanceKm: 168,
    elevation: 220,
    rating: 4.5,
    reviewCount: 156,
    basePrice: 600,
    images: [
      U("1517824806704-9040b037703b"),
      U("1504280390367-361c6d9f38f4"),
      U("1523987355523-c7b5b0dd90a7"),
      U("1487730116645-74489c95b41b"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "restaurant",
      "river",
      "parking",
      "firepit",
      "dishwash",
      "petFriendly",
      "store",
    ],
    kind: "riverine",
    seed: 5150,
  },
  {
    id: "na-saphan",
    slug: "na-saphan",
    name: "ณ สะปันแคมป์ปิ้ง",
    nameEn: "Na Saphan Camping",
    tagline: "ห้องพักแอร์และลานเต็นท์ริมลำธาร หมู่บ้านสะปัน",
    description:
      "ที่พักริมลำธารใสในหมู่บ้านสะปัน อ.บ่อเกลือ จ.น่าน มีห้องพักติดแอร์ 8 ห้องสำหรับ 2 ท่าน พร้อมแพ็กเกจอาหารเช้าและทริปเที่ยวน้ำตกห้วยโทน และลานกางเต็นท์ร่มรื่นสำหรับสายแคมป์ ใกล้บ่อเกลือโบราณและดอยภูคา",
    province: "น่าน",
    district: "บ่อเกลือ",
    address: "47 หมู่ 1 ต.ดงพญา อ.บ่อเกลือ จ.น่าน 55220",
    latitude: 19.192509,
    longitude: 101.1978284,
    distanceKm: 760,
    elevation: 640,
    rating: 4.8,
    reviewCount: 29,
    basePrice: 200,
    images: [
      U("1533873984035-25970ab07461"),
      U("1508873696983-2dfd5898f08b"),
      U("1504280390367-361c6d9f38f4"),
      U("1441974231531-c6227db76b6e"),
    ],
    amenities: [
      "toilet",
      "shower",
      "electricity",
      "wifi",
      "restaurant",
      "river",
      "mountain",
      "parking",
      "firepit",
    ],
    kind: "riverine",
    seed: 5512,
  },
];

function worldFor(s: SiteSeed): WorldConfig {
  const extra: Partial<WorldConfig> =
    s.id === "lakeside-camp"
      ? {
          ponds: [
            { x: 38, z: -4, r: 22 },
            { x: 58, z: 18, r: 9 },
          ],
          streams: [
            [
              [108, -90],
              [78, -48],
              [56, -18],
              [38, -4],
            ],
            [
              [24, 110],
              [8, 72],
              [-18, 48],
              [-36, 122],
            ],
          ],
        }
      : s.id === "river-camp"
        ? { amplitude: 4.2, ponds: [{ x: -18, z: 88, r: 8 }] }
        : s.id === "forest-camp"
          ? { ponds: [{ x: 32, z: 6, r: 16 }] }
          : {};
  return makeWorld(s.seed, s.kind, extra);
}

export const CAMPS: CampingSite[] = SEEDS.map((s) => ({
  id: s.id,
  slug: s.slug,
  name: s.name,
  nameEn: s.nameEn,
  tagline: s.tagline,
  description: s.description,
  province: s.province,
  district: s.district,
  address: s.address,
  latitude: s.latitude,
  longitude: s.longitude,
  distanceKm: s.distanceKm,
  elevation: s.elevation,
  rating: s.rating,
  reviewCount: s.reviewCount,
  priceFrom: s.basePrice,
  images: s.images,
  amenities: s.amenities,
  checkIn: "14:00",
  checkOut: "12:00",
  rules: [
    "งดส่งเสียงดังหลัง 22:00 น.",
    "ก่อไฟได้เฉพาะในจุดที่กำหนด",
    "แยกขยะก่อนทิ้งทุกครั้ง",
    "สัตว์เลี้ยงต้องใส่สายจูงตลอดเวลา",
  ],
  world: worldFor(s),
}));

export const PLOTS: CampingPlot[] = SEEDS.flatMap((s, i) =>
  buildPlots({
    id: s.id,
    world: worldFor(s),
    latitude: s.latitude,
    longitude: s.longitude,
    basePrice: s.basePrice,
    seedOffset: i * 101,
  }),
);

export const MAP_OBJECTS: MapObject[] = CAMPS.flatMap((c) =>
  buildMapObjects(c.id, c.world),
);

const REVIEW_TEXT = [
  "วิวดีมากครับ ตื่นมาเจอทะเลหมอกเต็มหุบเขา เจ้าหน้าที่ดูแลดีสุดๆ",
  "ห้องน้ำสะอาดเกินคาด น้ำอุ่นแรงดี พาลูกมาสองคนสบายมาก",
  "จองผ่านแผนที่ 3D สนุกดี เห็นเลยว่าแปลงเราอยู่ตรงไหน ไม่ต้องเดา",
  "โซน C ริมน้ำคุ้มมาก เสียงน้ำไหลกล่อมนอนทั้งคืน",
  "ที่จอดรถใกล้แปลง ขนของสะดวก แต่ช่วงเสาร์คนเยอะหน่อย",
  "ลานกว้าง พื้นเรียบ กางเต็นท์ง่าย มีปลั๊กไฟให้ด้วย",
  "อาหารที่ร้านอร่อย ราคาไม่แพง กาแฟเช้าดีงาม",
  "หมาเราวิ่งเล่นได้เต็มที่ Pet friendly จริง",
];

const REVIEW_NAMES = [
  "ณัฐพงษ์ ว.",
  "Pimchanok S.",
  "กิตติพัฒน์ ธ.",
  "Warisa T.",
  "ธนกฤต ม.",
  "Nichapat K.",
  "อรรถพล ส.",
  "Siriporn L.",
];

export const REVIEWS: Review[] = CAMPS.flatMap((camp, ci) => {
  const rand = rng(camp.world.seed + 55);
  return Array.from({ length: 6 }).map((_, i) => ({
    id: `${camp.id}-rv-${i}`,
    campingSiteId: camp.id,
    author: REVIEW_NAMES[(ci * 3 + i) % REVIEW_NAMES.length],
    avatar: `https://api.dicebear.com/9.x/notionists/svg?seed=${camp.id}${i}&backgroundColor=e3d8bf,d6e4d8,efe7d4`,
    rating: rand() > 0.25 ? 5 : 4,
    date: new Date(2026, 6 - (i % 5), 3 + i * 3).toISOString(),
    comment: REVIEW_TEXT[(ci * 2 + i) % REVIEW_TEXT.length],
  }));
});
