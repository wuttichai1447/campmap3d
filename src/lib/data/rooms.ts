import type { PriceTarget } from "@/lib/types";

const U = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const ROOM_IMAGES = [
  U("1566073771259-6a8506099945"),
  U("1505693416388-ac5ce068fe85"),
  U("1522771739844-6a9f6d5f14af"),
  U("1631049307264-da0ec9d70304"),
  U("1590490360182-c33d57733427"),
  U("1618773928121-c32242e63f39"),
];

export interface RoomSeed {
  id: string;
  campingSiteId: string;
  name: string;
  description: string;
  bedType: string;
  baseGuests: number;
  maxGuests: number;
  price: number;
  extraGuestFee: number;
  images: string[];
  amenities: string[];
  sortOrder: number;
}

export interface RatePlanSeed {
  id: string;
  campingSiteId: string;
  name: string;
  description: string;
  pricePerNight: number;
  pricePerStay: number;
  sortOrder: number;
}

export interface SeasonSeed {
  id: string;
  campingSiteId: string;
  name: string;
  startDate: string;
  endDate: string;
  target: PriceTarget;
  percent: number;
}

const NA_SAPHAN = "na-saphan";

export const ROOMS: RoomSeed[] = Array.from({ length: 8 }, (_, i) => {
  const n = i + 1;
  const twin = n % 2 === 0;
  return {
    id: `${NA_SAPHAN}-room-${String(n).padStart(2, "0")}`,
    campingSiteId: NA_SAPHAN,
    name: `ห้อง ${n}`,
    description: n <= 4
      ? "ห้องพักติดแอร์ ฝั่งลำธาร มีระเบียงนั่งฟังเสียงน้ำ"
      : "ห้องพักติดแอร์ ฝั่งสวน เงียบสงบ วิวภูเขา",
    bedType: twin ? "2 เตียงเดี่ยว" : "เตียงคู่",
    baseGuests: 2,
    maxGuests: 3,
    price: 1700,
    extraGuestFee: 300,
    images: [ROOM_IMAGES[i % ROOM_IMAGES.length], ROOM_IMAGES[(i + 3) % ROOM_IMAGES.length]],
    amenities: ["แอร์", "ห้องน้ำในตัว", "น้ำอุ่น", "Wi-Fi", "ผ้าเช็ดตัว"],
    sortOrder: n,
  };
});

export const RATE_PLANS: RatePlanSeed[] = [
  {
    id: `${NA_SAPHAN}-plan-room`,
    campingSiteId: NA_SAPHAN,
    name: "ห้องพักอย่างเดียว",
    description: "",
    pricePerNight: 0,
    pricePerStay: 0,
    sortOrder: 1,
  },
  {
    id: `${NA_SAPHAN}-plan-breakfast`,
    campingSiteId: NA_SAPHAN,
    name: "พร้อมอาหารเช้า",
    description: "อาหารเช้าสำหรับ 2 ท่าน ทุกเช้า",
    pricePerNight: 300,
    pricePerStay: 0,
    sortOrder: 2,
  },
  {
    id: `${NA_SAPHAN}-plan-tour`,
    campingSiteId: NA_SAPHAN,
    name: "อาหารเช้า + เที่ยวน้ำตกห้วยโทน",
    description: "อาหารเช้าทุกเช้า และทริปพาเที่ยวน้ำตกห้วยโทน 1 ครั้ง",
    pricePerNight: 300,
    pricePerStay: 300,
    sortOrder: 3,
  },
];

export const SEASONS: SeasonSeed[] = [
  {
    id: `${NA_SAPHAN}-season-newyear`,
    campingSiteId: NA_SAPHAN,
    name: "ช่วงปีใหม่",
    startDate: "2026-12-28",
    endDate: "2027-01-02",
    target: "ROOM",
    percent: 10,
  },
  {
    id: `${NA_SAPHAN}-season-green`,
    campingSiteId: NA_SAPHAN,
    name: "Green Season",
    startDate: "2027-07-01",
    endDate: "2027-09-30",
    target: "ROOM",
    percent: -15,
  },
];
