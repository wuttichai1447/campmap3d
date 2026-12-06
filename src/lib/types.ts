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
  payment?: CampPaymentInfo;
  contactPhone?: string;
  lineId?: string;
  roomCount?: number;
  plotCount?: number;
}

export interface CampPaymentInfo {
  promptPayId?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNo?: string;
}

export type RoomStatus = "ACTIVE" | "MAINTENANCE" | "HIDDEN";

export interface Room {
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
  status: RoomStatus;
  sortOrder: number;
}

export interface RatePlan {
  id: string;
  campingSiteId: string;
  name: string;
  description: string;
  pricePerNight: number;
  pricePerStay: number;
  active: boolean;
  sortOrder: number;
}

export type PriceTarget = "ALL" | "ROOM" | "PLOT";

export interface SeasonRate {
  id: string;
  campingSiteId: string;
  name: string;
  /** YYYY-MM-DD, first night covered */
  startDate: string;
  /** YYYY-MM-DD, last night covered */
  endDate: string;
  target: PriceTarget;
  percent: number;
  active: boolean;
}

export interface DateBlock {
  id: string;
  campingSiteId: string;
  roomId?: string;
  plotId?: string;
  /** YYYY-MM-DD, first closed night */
  startDate: string;
  /** YYYY-MM-DD, exclusive */
  endDate: string;
  reason: string;
}

export interface RoomAvailability extends Room {
  available: boolean;
}

export interface StayInfo {
  rooms: RoomAvailability[];
  ratePlans: RatePlan[];
  seasons: SeasonRate[];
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
  | "VERIFYING"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED";
export type BookingKind = "CAMPING" | "ROOM";
export type BookingSource =
  | "ONLINE"
  | "WALK_IN"
  | "PHONE"
  | "LINE"
  | "FACEBOOK"
  | "OTHER";
export type PaymentMethod = "QR" | "TRANSFER" | "CARD" | "CASH";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface BookingRoomLine {
  id: string;
  name: string;
  guests: number;
  price: number;
}

export interface Booking {
  id: string;
  code: string;
  userId: string;
  campingSiteId: string;
  campName: string;
  campImage: string;
  province: string;
  kind: BookingKind;
  source: BookingSource;
  plotIds: string[];
  plotNames: string[];
  rooms: BookingRoomLine[];
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  tents: number;
  pricePerNight: number;
  subtotal: number;
  equipment: BookingEquipmentLine[];
  equipmentTotal: number;
  ratePlanName?: string;
  ratePlanTotal: number;
  serviceFee: number;
  total: number;
  status: BookingStatus;
  contact: { name: string; phone: string; email: string; note?: string };
  adminNote?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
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
  hasSlip: boolean;
  note?: string;
  verifiedAt?: string;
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
