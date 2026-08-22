import type { Amenity, AmenityKey } from "@/lib/types";

export const AMENITIES: Amenity[] = [
  { key: "toilet", label: "ห้องน้ำ", icon: "Toilet" },
  { key: "shower", label: "ห้องอาบน้ำ", icon: "ShowerHead" },
  { key: "electricity", label: "ไฟฟ้า", icon: "Zap" },
  { key: "wifi", label: "WiFi", icon: "Wifi" },
  { key: "restaurant", label: "ร้านอาหาร", icon: "UtensilsCrossed" },
  { key: "viewpoint", label: "จุดชมวิว", icon: "Binoculars" },
  { key: "river", label: "ติดแม่น้ำ", icon: "Waves" },
  { key: "mountain", label: "ติดภูเขา", icon: "Mountain" },
  { key: "petFriendly", label: "Pet Friendly", icon: "PawPrint" },
  { key: "parking", label: "ที่จอดรถ", icon: "CircleParking" },
  { key: "firepit", label: "จุดก่อไฟ", icon: "Flame" },
  { key: "store", label: "ร้านค้า", icon: "Store" },
  { key: "dishwash", label: "จุดล้างจาน", icon: "Droplets" },
  { key: "shelter", label: "ศาลาพักผ่อน", icon: "TentTree" },
];

export const AMENITY_MAP: Record<AmenityKey, Amenity> = AMENITIES.reduce(
  (acc, a) => {
    acc[a.key] = a;
    return acc;
  },
  {} as Record<AmenityKey, Amenity>,
);

export const FILTER_AMENITIES: AmenityKey[] = [
  "toilet",
  "shower",
  "electricity",
  "wifi",
  "restaurant",
  "viewpoint",
  "river",
  "mountain",
  "petFriendly",
];

export const PROVINCES = [
  "เชียงใหม่",
  "เชียงราย",
  "กาญจนบุรี",
  "นครนายก",
  "เลย",
  "เพชรบูรณ์",
  "ราชบุรี",
  "นครราชสีมา",
];
