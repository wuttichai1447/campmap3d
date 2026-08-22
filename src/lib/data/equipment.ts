import type {
  BookingEquipmentLine,
  EquipmentCategory,
  EquipmentItem,
} from "@/lib/types";

export const EQUIPMENT: EquipmentItem[] = [
  {
    id: "tent-2",
    name: "เต็นท์ 2 คน",
    nameEn: "2-person tent",
    description: "เต็นท์โดมกันฝน สำหรับ 1–2 คน พร้อมเสาและหมุด",
    price: 350,
    billing: "per-night",
    category: "shelter",
    essential: true,
    icon: "Tent",
  },
  {
    id: "tent-4",
    name: "เต็นท์ 4 คน",
    nameEn: "4-person tent",
    description: "เต็นท์ครอบครัว กันน้ำ เหมาะกับกลุ่มเล็ก",
    price: 550,
    billing: "per-night",
    category: "shelter",
    essential: true,
    icon: "TentTree",
  },
  {
    id: "tarp",
    name: "ผ้าใบ / กราวด์ชีท",
    nameEn: "Tarp / groundsheet",
    description: "ปูพื้นกันความชื้น และคลุมกันฝน",
    price: 80,
    billing: "per-night",
    category: "shelter",
    essential: true,
    icon: "Layers",
  },
  {
    id: "sleeping-bag",
    name: "ถุงนอน",
    nameEn: "Sleeping bag",
    description: "ถุงนอนอุณหภูมิสบาย เหมาะกับอากาศเขา",
    price: 80,
    billing: "per-night",
    category: "sleep",
    essential: true,
    icon: "BedDouble",
  },
  {
    id: "sleeping-pad",
    name: "แผ่นรองนอน",
    nameEn: "Sleeping pad",
    description: "แผ่นโฟม/เป่าลม ลดความเย็นจากพื้น",
    price: 50,
    billing: "per-night",
    category: "sleep",
    essential: true,
    icon: "RectangleHorizontal",
  },
  {
    id: "lantern",
    name: "ตะเกียงแคมป์",
    nameEn: "Camp lantern",
    description: "ไฟ LED ชาร์จได้ สว่างทั้งแปลง",
    price: 50,
    billing: "per-night",
    category: "light",
    essential: true,
    icon: "Lamp",
  },
  {
    id: "headlamp",
    name: "ไฟฉายคาดหัว",
    nameEn: "Headlamp",
    description: "เดินกลางคืน เข้าห้องน้ำ มือว่าง",
    price: 40,
    billing: "per-night",
    category: "light",
    essential: true,
    icon: "Flashlight",
  },
  {
    id: "stove",
    name: "เตาแก๊สพกพา + ถังแก๊ส",
    nameEn: "Portable stove",
    description: "ชุดเตาพร้อมแก๊สกระป๋อง สำหรับต้ม/ผัด",
    price: 120,
    billing: "per-night",
    category: "cook",
    essential: true,
    icon: "Flame",
  },
  {
    id: "cookset",
    name: "ชุดหม้อกระทะ",
    nameEn: "Cookset",
    description: "หม้อ กระทะ ทัพพี จาน ช้อน ส้อม",
    price: 80,
    billing: "per-night",
    category: "cook",
    essential: true,
    icon: "CookingPot",
  },
  {
    id: "cooler",
    name: "กระติกน้ำแข็ง",
    nameEn: "Cooler box",
    description: "เก็บอาหารและเครื่องดื่มให้เย็น",
    price: 100,
    billing: "per-night",
    category: "cook",
    essential: false,
    icon: "Snowflake",
  },
  {
    id: "water-jug",
    name: "ถังน้ำ 20 ลิตร",
    nameEn: "Water container",
    description: "น้ำใช้ล้างจาน / ล้างหน้า ที่แปลง",
    price: 40,
    billing: "per-night",
    category: "cook",
    essential: true,
    icon: "Droplets",
  },
  {
    id: "chair",
    name: "เก้าอี้แคมป์",
    nameEn: "Camp chair",
    description: "เก้าอี้พับนั่งรอบกองไฟ",
    price: 40,
    billing: "per-night",
    category: "comfort",
    essential: false,
    icon: "Armchair",
  },
  {
    id: "table",
    name: "โต๊ะพับ",
    nameEn: "Folding table",
    description: "โต๊ะปิกนิก สำหรับทำอาหารและกินข้าว",
    price: 80,
    billing: "per-night",
    category: "comfort",
    essential: false,
    icon: "Table2",
  },
  {
    id: "firewood",
    name: "ฟืน 1 มัด",
    nameEn: "Firewood bundle",
    description: "ฟืนแห้งพร้อมจุด ใช้ได้ทั้งทริป",
    price: 120,
    billing: "per-stay",
    category: "comfort",
    essential: false,
    icon: "TreePine",
  },
  {
    id: "powerbank",
    name: "พาวเวอร์แบงก์",
    nameEn: "Power bank",
    description: "ชาร์จมือถือเมื่อแปลงไม่มีปลั๊ก",
    price: 80,
    billing: "per-night",
    category: "light",
    essential: false,
    icon: "BatteryCharging",
  },
  {
    id: "bug-net",
    name: "มุ้งครอบ / ยากันยุง",
    nameEn: "Mosquito kit",
    description: "มุ้งเล็กกับยากันยุงชนิดจุด",
    price: 60,
    billing: "per-night",
    category: "comfort",
    essential: false,
    icon: "Bug",
  },
  {
    id: "fishing-rod",
    name: "คันเบ็ดสปินนิ่ง",
    nameEn: "Spinning rod",
    description: "คันเบ็ดพร้อมรอก เหมาะกับน้ำนิ่งและลำธาร",
    price: 150,
    billing: "per-night",
    category: "fishing",
    essential: false,
    icon: "Fish",
  },
  {
    id: "fishing-kit",
    name: "ชุดเบ็ดครบเซ็ต",
    nameEn: "Fishing starter kit",
    description: "คันเบ็ด รอก สาย ตะขอ ทุ่น และตะกั่ว ในกล่องเดียว",
    price: 250,
    billing: "per-night",
    category: "fishing",
    essential: false,
    icon: "FishSymbol",
  },
  {
    id: "landing-net",
    name: "สวิงจับปลา",
    nameEn: "Landing net",
    description: "สวิงพับได้ จับปลาขึ้นฝั่งโดยไม่ทำร้ายตัว",
    price: 60,
    billing: "per-night",
    category: "fishing",
    essential: false,
    icon: "CircleDot",
  },
  {
    id: "tackle-box",
    name: "กล่องเหยื่อปลอม",
    nameEn: "Tackle box",
    description: "เหยื่อปลอมหลายแบบ ตะขอ และอุปกรณ์เล็ก",
    price: 100,
    billing: "per-night",
    category: "fishing",
    essential: false,
    icon: "Package",
  },
  {
    id: "live-bait",
    name: "เหยื่อสด / เหยื่อหมัก",
    nameEn: "Bait pack",
    description: "แพ็กเหยื่อพร้อมใช้ เหมาะกับทริปหนึ่งครั้ง",
    price: 80,
    billing: "per-stay",
    category: "fishing",
    essential: false,
    icon: "Worm",
  },
];

export const EQUIPMENT_MAP: Record<string, EquipmentItem> = Object.fromEntries(
  EQUIPMENT.map((item) => [item.id, item]),
);

export const EQUIPMENT_CATEGORIES: {
  key: EquipmentCategory;
  label: string;
}[] = [
  { key: "shelter", label: "ที่พัก / เต็นท์" },
  { key: "sleep", label: "นอน" },
  { key: "cook", label: "ทำอาหาร" },
  { key: "light", label: "แสงไฟ" },
  { key: "comfort", label: "นั่งเล่น / อื่นๆ" },
  { key: "fishing", label: "ตกปลา" },
];

export function lineTotal(
  item: EquipmentItem,
  qty: number,
  nights: number,
) {
  if (qty <= 0) return 0;
  const units = item.billing === "per-night" ? nights : 1;
  return item.price * qty * units;
}

export function resolveEquipmentLines(
  selected: { id: string; qty: number }[],
  nights: number,
): BookingEquipmentLine[] {
  return selected
    .filter((row) => row.qty > 0)
    .flatMap((row) => {
      const item = EQUIPMENT_MAP[row.id];
      if (!item) return [];
      return [
        {
          id: item.id,
          name: item.name,
          qty: row.qty,
          unitPrice: item.price,
          billing: item.billing,
          lineTotal: lineTotal(item, row.qty, nights),
        },
      ];
    });
}

export function sumEquipment(
  selected: { id: string; qty: number }[],
  nights: number,
) {
  return resolveEquipmentLines(selected, nights).reduce(
    (sum, line) => sum + line.lineTotal,
    0,
  );
}

export const DEFAULT_EQUIPMENT_STOCK: Record<string, number> = {
  "tent-2": 6,
  "tent-4": 4,
  tarp: 10,
  "sleeping-bag": 16,
  "sleeping-pad": 16,
  lantern: 12,
  headlamp: 12,
  stove: 8,
  cookset: 8,
  cooler: 6,
  "water-jug": 10,
  chair: 20,
  table: 10,
  firewood: 30,
  powerbank: 8,
  "bug-net": 12,
  "fishing-rod": 8,
  "fishing-kit": 5,
  "landing-net": 8,
  "tackle-box": 6,
  "live-bait": 20,
};

/** How long an unpaid booking holds a plot / gear, in minutes. */
export const BOOKING_HOLD_MINUTES = 30;
