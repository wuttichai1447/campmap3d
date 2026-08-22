/* =========================================================================
 *  CampMap 3D — Domain types
 *  These mirror prisma/schema.prisma so the mock repository can be swapped
 *  for a real Prisma client without touching the UI layer.
 * ========================================================================= */

export type Role = "USER" | "ADMIN";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phone?: string;
  role: Role;
  createdAt: string;
}

export type AmenityKey =
  | "toilet"
  | "shower"
  | "electricity"
  | "wifi"
  | "restaurant"
  | "viewpoint"
  | "river"
  | "mountain"
  | "petFriendly"
  | "parking"
  | "firepit"
  | "store"
  | "dishwash"
  | "shelter";

export interface Amenity {
  key: AmenityKey;
  label: string;
  icon: string;
}

export type PlotStatus = "AVAILABLE" | "SELECTED" | "BOOKED" | "MAINTENANCE";
export type TerrainType = "GRASS" | "GRAVEL" | "SAND" | "WOOD_DECK" | "SLOPE";
export type ViewType =
  | "MOUNTAIN"
  | "RIVER"
  | "FOREST"
  | "LAKE"
  | "SUNRISE"
  | "VALLEY";

export interface CampingPlot {
  id: string;
  campingSiteId: string;
  name: string;
  zone: string;
  latitude: number;
  longitude: number;
  /** local 3D scene coordinates (metres) */
  positionX: number;
  positionY: number;
  positionZ: number;
  rotationY: number;
  width: number;
  depth: number;
  price: number;
  capacity: number;
  tentCapacity: number;
  status: PlotStatus;
  terrainType: TerrainType;
  viewType: ViewType;
  amenities: AmenityKey[];
  /** geo polygon [lng, lat][] used by the MapLibre layer */
  polygon: [number, number][];
}

export type MapObjectType =
  | "TREE"
  | "PINE"
  | "ROCK"
  | "ROAD"
  | "RIVER"
  | "BRIDGE"
  | "TOILET"
  | "OFFICE"
  | "DISHWASH"
  | "TRASH"
  | "PARKING"
  | "LAMP"
  | "VIEWPOINT"
  | "SIGN"
  | "CAR"
  | "FIREPIT"
  | "SHELTER";

export interface MapObject {
  id: string;
  campingSiteId: string;
  type: MapObjectType;
  label?: string;
  positionX: number;
  positionZ: number;
  rotationY: number;
  scale: number;
}

export interface CampingSite {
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
  /** distance from Bangkok in km — used for the “ระยะทาง” filter */
  distanceKm: number;
  elevation: number;
  rating: number;
  reviewCount: number;
  priceFrom: number;
  images: string[];
  amenities: AmenityKey[];
  checkIn: string;
  checkOut: string;
  rules: string[];
  /** procedural world configuration for the 3D scene */
  world: WorldConfig;
}

export type EquipmentCategory =
  | "shelter"
  | "sleep"
  | "cook"
  | "light"
  | "comfort"
  | "fishing";

export type EquipmentBilling = "per-night" | "per-stay";

export interface EquipmentItem {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  price: number;
  billing: EquipmentBilling;
  category: EquipmentCategory;
  essential: boolean;
  icon: string;
}

export interface BookingEquipmentLine {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
  billing: EquipmentBilling;
  lineTotal: number;
}

export interface WorldConfig {
  seed: number;
  /** terrain height amplitude in metres */
  amplitude: number;
  /** dominant palette of the scene */
  palette: {
    grass: string;
    grassDark: string;
    dirt: string;
    rock: string;
    water: string;
    foliage: string[];
    sky: string;
    fog: string;
  };
  treeCount: number;
  rockCount: number;
  /** control points of the main river spline in scene space */
  river: [number, number][];
  /** tributary creeks that join the river */
  streams: [number, number][][];
  /** still-water ponds / forest pools */
  ponds: { x: number; z: number; r: number }[];
  roads: [number, number][][];
  mountains: { x: number; z: number; r: number; h: number }[];
}

export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED";
export type PaymentMethod = "QR" | "TRANSFER" | "CARD";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface Booking {
  id: string;
  code: string;
  userId: string;
  campingSiteId: string;
  campName: string;
  campImage: string;
  province: string;
  plotIds: string[];
  plotNames: string[];
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  tents: number;
  pricePerNight: number;
  subtotal: number;
  equipment: BookingEquipmentLine[];
  equipmentTotal: number;
  serviceFee: number;
  total: number;
  status: BookingStatus;
  contact: { name: string; phone: string; email: string; note?: string };
  createdAt: string;
  payment?: Payment;
}

export interface Payment {
  id: string;
  bookingId: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  reference: string;
  paidAt?: string;
}

export interface Review {
  id: string;
  campingSiteId: string;
  author: string;
  avatar: string;
  rating: number;
  date: string;
  comment: string;
}

export interface SearchFilters {
  q?: string;
  province?: string;
  district?: string;
  minPrice?: number;
  maxPrice?: number;
  maxDistance?: number;
  amenities?: AmenityKey[];
  sort?: "recommended" | "price-asc" | "price-desc" | "rating" | "distance";
}

export interface AvailabilityQuery {
  campId: string;
  checkIn: string;
  checkOut: string;
}

export interface EquipmentAvailability {
  id: string;
  stock: number;
  reserved: number;
  available: number;
}

export interface PlotAvailability {
  plotId: string;
  status: PlotStatus;
}
