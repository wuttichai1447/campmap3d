import "server-only";

import type {
  AmenityKey,
  Booking,
  BookingKind,
  BookingSource,
  BookingStatus,
  CampingPlot,
  CampingSite,
  DateBlock,
  EquipmentAvailability,
  MapObject,
  Payment,
  PaymentMethod,
  PlotAvailability,
  PlotStatus,
  RatePlan,
  Review,
  Room,
  RoomAvailability,
  SearchFilters,
  SeasonRate,
  StayInfo,
  WorldConfig,
} from "@/lib/types";
import {
  BOOKING_HOLD_MINUTES,
  DEFAULT_EQUIPMENT_STOCK,
  EQUIPMENT_MAP,
  resolveEquipmentLines,
} from "@/lib/data/equipment";
import { DEMO_PAYMENT, SERVICE_FEE, nightsBetween } from "@/lib/format";
import { quotePlots, quoteRoom } from "@/lib/pricing";
import { prisma } from "@/lib/db/prisma";
import type {
  Booking as DbBooking,
  BookingEquipment,
  BookingPlot,
  BookingRoom,
  CampingPlot as DbPlot,
  CampingSite as DbCamp,
  DateBlock as DbBlock,
  MapObject as DbObject,
  Payment as DbPayment,
  PlotAmenity,
  Prisma,
  RatePlan as DbRatePlan,
  Review as DbReview,
  Room as DbRoom,
  SeasonRate as DbSeason,
  SiteAmenity,
} from "@prisma/client";

export class BookingConflictError extends Error {
  constructor(
    public code:
      | "PLOT_TAKEN"
      | "ROOM_TAKEN"
      | "EQUIPMENT_UNAVAILABLE"
      | "PLOT_CLOSED"
      | "INVALID"
      | "AUTH",
    message: string,
  ) {
    super(message);
    this.name = "BookingConflictError";
  }
}

const campInclude = {
  amenities: true,
  _count: { select: { rooms: { where: { status: "ACTIVE" } }, plots: true } },
} as const;

const plotInclude = {
  amenities: true,
} as const;

const bookingInclude = {
  plots: { include: { plot: true } },
  rooms: { include: { room: true } },
  equipment: true,
  payment: { omit: { slipImage: true } },
  site: true,
} as const;

/** Prisma's default 5s interactive-transaction timeout is too tight for a cold serverless DB. */
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

type CampRow = DbCamp & {
  amenities: SiteAmenity[];
  _count?: { rooms: number; plots: number };
};
type PlotRow = DbPlot & { amenities: PlotAmenity[] };
type BookingRow = DbBooking & {
  plots: (BookingPlot & { plot: DbPlot })[];
  rooms: (BookingRoom & { room: DbRoom })[];
  equipment: BookingEquipment[];
  payment: (Omit<DbPayment, "slipImage"> & { slipImage?: string | null }) | null;
  site: DbCamp;
};

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function asDate(iso: string) {
  return new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
}

function mapCamp(row: CampRow): CampingSite {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nameEn: row.nameEn,
    tagline: row.tagline,
    description: row.description,
    province: row.province,
    district: row.district,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    distanceKm: row.distanceKm,
    elevation: row.elevation,
    rating: row.rating,
    reviewCount: row.reviewCount,
    priceFrom: row.priceFrom,
    images: (row.images as string[]) ?? [],
    amenities: row.amenities.map((a) => a.amenityKey as AmenityKey),
    checkIn: row.checkIn,
    checkOut: row.checkOut,
    rules: (row.rules as string[]) ?? [],
    world: row.world as unknown as WorldConfig,
    payment: {
      promptPayId: row.promptPayId ?? undefined,
      bankName: row.bankName ?? undefined,
      bankAccountName: row.bankAccountName ?? undefined,
      bankAccountNo: row.bankAccountNo ?? undefined,
    },
    contactPhone: row.contactPhone ?? undefined,
    lineId: row.lineId ?? undefined,
    roomCount: row._count?.rooms,
    plotCount: row._count?.plots,
  };
}

function mapRoom(row: DbRoom): Room {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    name: row.name,
    description: row.description,
    bedType: row.bedType,
    baseGuests: row.baseGuests,
    maxGuests: row.maxGuests,
    price: row.price,
    extraGuestFee: row.extraGuestFee,
    images: (row.images as string[]) ?? [],
    amenities: (row.amenities as string[]) ?? [],
    status: row.status,
    sortOrder: row.sortOrder,
  };
}

function mapRatePlan(row: DbRatePlan): RatePlan {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    name: row.name,
    description: row.description,
    pricePerNight: row.pricePerNight,
    pricePerStay: row.pricePerStay,
    active: row.active,
    sortOrder: row.sortOrder,
  };
}

function mapSeason(row: DbSeason): SeasonRate {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    name: row.name,
    startDate: isoDate(row.startDate),
    endDate: isoDate(row.endDate),
    target: row.target,
    percent: row.percent,
    active: row.active,
  };
}

function mapBlock(row: DbBlock): DateBlock {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    roomId: row.roomId ?? undefined,
    plotId: row.plotId ?? undefined,
    startDate: isoDate(row.startDate),
    endDate: isoDate(row.endDate),
    reason: row.reason,
  };
}

function mapPlot(row: PlotRow): CampingPlot {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    name: row.name,
    zone: row.zone,
    latitude: row.latitude,
    longitude: row.longitude,
    positionX: row.positionX,
    positionY: row.positionY,
    positionZ: row.positionZ,
    rotationY: row.rotationY,
    width: row.width,
    depth: row.depth,
    price: row.price,
    capacity: row.capacity,
    tentCapacity: row.tentCapacity,
    status: row.status,
    terrainType: row.terrainType,
    viewType: row.viewType,
    amenities: row.amenities.map((a) => a.amenityKey as AmenityKey),
    polygon: (row.polygon as [number, number][]) ?? [],
  };
}

function mapObject(row: DbObject): MapObject {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    type: row.type,
    label: row.label ?? undefined,
    positionX: row.positionX,
    positionZ: row.positionZ,
    rotationY: row.rotationY,
    scale: row.scale,
  };
}

function mapReview(row: DbReview): Review {
  return {
    id: row.id,
    campingSiteId: row.campingSiteId,
    author: row.author,
    avatar: row.avatar,
    rating: row.rating,
    date: row.createdAt.toISOString(),
    comment: row.comment,
  };
}

function mapPayment(
  row: Omit<DbPayment, "slipImage"> & { slipImage?: string | null },
  hasSlip?: boolean,
): Payment {
  return {
    id: row.id,
    bookingId: row.bookingId,
    method: row.method,
    amount: row.amount,
    status: row.status,
    reference: row.reference,
    // slipImage is omitted from list queries; customer QR/TRANSFER payments always carry a slip
    hasSlip:
      hasSlip ??
      (row.slipImage !== undefined
        ? Boolean(row.slipImage)
        : row.method === "QR" || row.method === "TRANSFER"),
    note: row.note ?? undefined,
    verifiedAt: row.verifiedAt?.toISOString(),
    paidAt: row.paidAt?.toISOString(),
  };
}

function mapBooking(row: BookingRow): Booking {
  const images = (row.site.images as string[]) ?? [];
  const roomImage =
    row.kind === "ROOM"
      ? ((row.rooms[0]?.room.images as string[] | undefined)?.[0] ?? undefined)
      : undefined;
  return {
    id: row.id,
    code: row.code,
    userId: row.userId,
    campingSiteId: row.campingSiteId,
    campName: row.site.name,
    campImage: roomImage ?? images[0] ?? "",
    province: row.site.province,
    kind: row.kind,
    source: row.source,
    plotIds: row.plots.map((p) => p.plotId),
    plotNames: row.plots.map((p) => p.plot.name),
    rooms: row.rooms.map((r) => ({
      id: r.roomId,
      name: r.room.name,
      guests: r.guests,
      price: r.price,
    })),
    checkIn: isoDate(row.checkIn),
    checkOut: isoDate(row.checkOut),
    nights: row.nights,
    guests: row.guests,
    tents: row.tents,
    pricePerNight: row.pricePerNight,
    subtotal: row.subtotal,
    ratePlanName: row.ratePlanName ?? undefined,
    ratePlanTotal: row.ratePlanTotal,
    adminNote: row.adminNote ?? undefined,
    checkedInAt: row.checkedInAt?.toISOString(),
    checkedOutAt: row.checkedOutAt?.toISOString(),
    equipment: row.equipment.map((e) => ({
      id: e.equipmentId,
      name: e.name,
      qty: e.qty,
      unitPrice: e.unitPrice,
      billing: e.billing as Booking["equipment"][number]["billing"],
      lineTotal: e.lineTotal,
    })),
    equipmentTotal: row.equipmentTotal,
    serviceFee: row.serviceFee,
    total: row.total,
    status: row.status,
    contact: {
      name: row.contactName,
      phone: row.contactPhone,
      email: row.contactEmail,
      note: row.note ?? undefined,
    },
    createdAt: row.createdAt.toISOString(),
    payment: row.payment ? mapPayment(row.payment) : undefined,
  };
}

function holdingWhere(checkIn: Date, checkOut: Date) {
  const holdFrom = new Date(Date.now() - BOOKING_HOLD_MINUTES * 60_000);
  return {
    checkIn: { lt: checkOut },
    checkOut: { gt: checkIn },
    OR: [
      {
        status: {
          in: ["CONFIRMED", "COMPLETED", "VERIFYING"] as BookingStatus[],
        },
      },
      { status: "PENDING" as BookingStatus, createdAt: { gte: holdFrom } },
    ],
  };
}

function blockWhere(campId: string, from: Date, to: Date) {
  return {
    campingSiteId: campId,
    startDate: { lt: to },
    endDate: { gt: from },
  };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeBookingCode(checkIn: string, kind: BookingKind = "CAMPING") {
  const ymd = checkIn.slice(0, 10).replaceAll("-", "");
  let suffix = "";
  for (let i = 0; i < 5; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `${kind === "ROOM" ? "ROOM" : "CAMP"}-${ymd}-${suffix}`;
}

export async function listCamps(filters: SearchFilters = {}) {
  const { q, province, district, minPrice, maxPrice, maxDistance, amenities } =
    filters;

  const rows = await prisma.campingSite.findMany({
    include: campInclude,
    where: {
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { nameEn: { contains: q } },
              { province: { contains: q } },
              { district: { contains: q } },
            ],
          }
        : {}),
      ...(province && province !== "all" ? { province } : {}),
      ...(district && district !== "all" ? { district } : {}),
      ...(typeof minPrice === "number" ? { priceFrom: { gte: minPrice } } : {}),
      ...(typeof maxPrice === "number" ? { priceFrom: { lte: maxPrice } } : {}),
      ...(typeof maxDistance === "number"
        ? { distanceKm: { lte: maxDistance } }
        : {}),
      ...(amenities?.length
        ? {
            AND: amenities.map((key) => ({
              amenities: { some: { amenityKey: key } },
            })),
          }
        : {}),
    },
  });

  const mapped = rows.map(mapCamp);
  switch (filters.sort) {
    case "price-asc":
      mapped.sort((a, b) => a.priceFrom - b.priceFrom);
      break;
    case "price-desc":
      mapped.sort((a, b) => b.priceFrom - a.priceFrom);
      break;
    case "rating":
      mapped.sort((a, b) => b.rating - a.rating);
      break;
    case "distance":
      mapped.sort((a, b) => a.distanceKm - b.distanceKm);
      break;
    default:
      mapped.sort(
        (a, b) => b.rating * b.reviewCount - a.rating * a.reviewCount,
      );
  }
  return mapped;
}

export async function getCamp(id: string): Promise<CampingSite | null> {
  const row = await prisma.campingSite.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: campInclude,
  });
  return row ? mapCamp(row) : null;
}

export async function getPlots(campId: string): Promise<CampingPlot[]> {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const rows = await prisma.campingPlot.findMany({
    where: { campingSiteId: camp.id },
    include: plotInclude,
    orderBy: { name: "asc" },
  });
  return rows.map(mapPlot);
}

export async function getPlot(plotId: string): Promise<CampingPlot | null> {
  const row = await prisma.campingPlot.findUnique({
    where: { id: plotId },
    include: plotInclude,
  });
  return row ? mapPlot(row) : null;
}

export async function getMapObjects(campId: string): Promise<MapObject[]> {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const rows = await prisma.mapObject.findMany({
    where: { campingSiteId: camp.id },
  });
  return rows.map(mapObject);
}

export async function getReviews(campId: string): Promise<Review[]> {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const rows = await prisma.review.findMany({
    where: { campingSiteId: camp.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(mapReview);
}

export async function getCampMap(campId: string) {
  const camp = await getCamp(campId);
  if (!camp) return null;
  const [plots, objects] = await Promise.all([
    getPlots(camp.id),
    getMapObjects(camp.id),
  ]);
  return { camp, plots, objects };
}

export async function getAvailability(
  campId: string,
  checkIn?: string,
  checkOut?: string,
): Promise<PlotAvailability[]> {
  const plots = await getPlots(campId);
  if (!checkIn || !checkOut) {
    return plots.map((p) => ({ plotId: p.id, status: p.status }));
  }
  const from = asDate(checkIn);
  const to = asDate(checkOut);
  const campingSiteId = plots[0]?.campingSiteId;
  const [held, blocks] = await Promise.all([
    prisma.bookingPlot.findMany({
      where: {
        plotId: { in: plots.map((p) => p.id) },
        booking: holdingWhere(from, to),
      },
      select: { plotId: true },
    }),
    campingSiteId
      ? prisma.dateBlock.findMany({
          where: { ...blockWhere(campingSiteId, from, to), roomId: null },
          select: { plotId: true },
        })
      : Promise.resolve([]),
  ]);
  const taken = new Set(held.map((h) => h.plotId));
  const siteClosed = blocks.some((b) => !b.plotId);
  const closed = new Set(blocks.map((b) => b.plotId).filter(Boolean));
  return plots.map((p) => ({
    plotId: p.id,
    status:
      p.status === "MAINTENANCE" || siteClosed || closed.has(p.id)
        ? "MAINTENANCE"
        : p.status === "BOOKED" || taken.has(p.id)
          ? "BOOKED"
          : "AVAILABLE",
  }));
}

/* ------------------------------------------------------------------ Stay */

async function campRoomRows(campId: string, includeHidden = false) {
  return prisma.room.findMany({
    where: {
      campingSiteId: campId,
      ...(includeHidden ? {} : { status: { not: "HIDDEN" as const } }),
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

/** Room ids that cannot be sold for [from, to): booked, held, or blocked. */
async function unavailableRoomIds(
  db: Prisma.TransactionClient | typeof prisma,
  campId: string,
  from: Date,
  to: Date,
  excludeBookingId?: string,
) {
  const [held, blocks] = await Promise.all([
    db.bookingRoom.findMany({
      where: {
        booking: {
          campingSiteId: campId,
          ...holdingWhere(from, to),
          ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
        },
      },
      select: { roomId: true },
    }),
    db.dateBlock.findMany({
      where: { ...blockWhere(campId, from, to), plotId: null },
      select: { roomId: true },
    }),
  ]);
  if (blocks.some((b) => !b.roomId)) return "ALL" as const;
  return new Set([
    ...held.map((h) => h.roomId),
    ...blocks.map((b) => b.roomId!).filter(Boolean),
  ]);
}

export async function getStayInfo(
  campId: string,
  checkIn?: string,
  checkOut?: string,
): Promise<StayInfo | null> {
  const camp = await getCamp(campId);
  if (!camp) return null;
  const [rooms, plans, seasons] = await Promise.all([
    campRoomRows(camp.id),
    prisma.ratePlan.findMany({
      where: { campingSiteId: camp.id, active: true },
      orderBy: [{ sortOrder: "asc" }, { pricePerNight: "asc" }],
    }),
    prisma.seasonRate.findMany({
      where: { campingSiteId: camp.id, active: true },
      orderBy: { startDate: "asc" },
    }),
  ]);
  let blocked: Set<string> | "ALL" = new Set();
  if (checkIn && checkOut) {
    blocked = await unavailableRoomIds(
      prisma,
      camp.id,
      asDate(checkIn),
      asDate(checkOut),
    );
  }
  const roomsOut: RoomAvailability[] = rooms.map((r) => ({
    ...mapRoom(r),
    available:
      r.status === "ACTIVE" && blocked !== "ALL" && !blocked.has(r.id),
  }));
  return {
    rooms: roomsOut,
    ratePlans: plans.map(mapRatePlan),
    seasons: seasons.map(mapSeason),
  };
}

export async function getEquipmentAvailability(
  campId: string,
  checkIn: string,
  checkOut: string,
): Promise<EquipmentAvailability[]> {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const stocks = await prisma.campEquipmentStock.findMany({
    where: { campingSiteId: camp.id },
  });
  const from = asDate(checkIn);
  const to = asDate(checkOut);
  const reservedRows = await prisma.bookingEquipment.groupBy({
    by: ["equipmentId"],
    where: {
      booking: {
        campingSiteId: camp.id,
        ...holdingWhere(from, to),
      },
    },
    _sum: { qty: true },
  });
  const reservedMap = Object.fromEntries(
    reservedRows.map((r) => [r.equipmentId, r._sum.qty ?? 0]),
  );
  const stockMap = Object.fromEntries(
    stocks.map((s) => [s.equipmentId, s.quantity]),
  );
  return Object.keys(EQUIPMENT_MAP).map((id) => {
    const stock = stockMap[id] ?? DEFAULT_EQUIPMENT_STOCK[id] ?? 0;
    const reserved = reservedMap[id] ?? 0;
    return {
      id,
      stock,
      reserved,
      available: Math.max(0, stock - reserved),
    };
  });
}

export interface BookingFilters {
  userId?: string;
  campId?: string;
  status?: BookingStatus;
  kind?: BookingKind;
  q?: string;
  /** bookings whose stay overlaps [from, to) */
  from?: string;
  to?: string;
  take?: number;
}

export async function listBookings(filters: BookingFilters | string = {}) {
  const f: BookingFilters =
    typeof filters === "string" ? { userId: filters } : filters;
  const where: Prisma.BookingWhereInput = {
    ...(f.userId ? { userId: f.userId } : {}),
    ...(f.campId ? { campingSiteId: f.campId } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.kind ? { kind: f.kind } : {}),
    ...(f.from ? { checkOut: { gt: asDate(f.from) } } : {}),
    ...(f.to ? { checkIn: { lt: asDate(f.to) } } : {}),
    ...(f.q
      ? {
          OR: [
            { code: { contains: f.q, mode: "insensitive" } },
            { contactName: { contains: f.q, mode: "insensitive" } },
            { contactPhone: { contains: f.q } },
            { contactEmail: { contains: f.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const rows = await prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
    take: f.take ?? 500,
  });
  return rows.map(mapBooking);
}

export async function getBooking(id: string) {
  const row = await prisma.booking.findFirst({
    where: { OR: [{ id }, { code: id }] },
    include: bookingInclude,
  });
  return row ? mapBooking(row) : null;
}

export interface CreateBookingInput {
  userId: string;
  campingSiteId: string;
  kind?: BookingKind;
  plotIds?: string[];
  rooms?: { id: string; guests: number }[];
  ratePlanId?: string | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  tents?: number;
  equipment?: { id: string; qty: number }[];
  contact: { name: string; phone: string; email?: string; note?: string };
  source?: BookingSource;
  /** Admin-only fields */
  status?: "PENDING" | "CONFIRMED";
  adminNote?: string;
  serviceFee?: number;
  paidWith?: PaymentMethod;
  actorId?: string;
}

function makeReference() {
  return `REF${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
  const kind: BookingKind = input.kind ?? "CAMPING";
  const plotIds = [...new Set(input.plotIds ?? [])];
  const roomReqs = [
    ...new Map((input.rooms ?? []).map((r) => [r.id, r])).values(),
  ];
  if (kind === "CAMPING" && !plotIds.length) {
    throw new BookingConflictError("INVALID", "กรุณาเลือกพื้นที่อย่างน้อย 1 แปลง");
  }
  if (kind === "ROOM" && !roomReqs.length) {
    throw new BookingConflictError("INVALID", "กรุณาเลือกห้องพักอย่างน้อย 1 ห้อง");
  }
  if (!input.checkIn || !input.checkOut || input.checkOut <= input.checkIn) {
    throw new BookingConflictError("INVALID", "วันเช็คเอาท์ต้องอยู่หลังวันเช็คอิน");
  }
  if (!input.contact?.name?.trim() || !input.contact?.phone?.trim()) {
    throw new BookingConflictError("INVALID", "กรอกชื่อและเบอร์โทรผู้จองให้ครบ");
  }

  const nights = nightsBetween(input.checkIn, input.checkOut);
  const from = asDate(input.checkIn);
  const to = asDate(input.checkOut);
  const [camp, user] = await Promise.all([
    getCamp(input.campingSiteId),
    prisma.user.findUnique({ where: { id: input.userId }, select: { id: true } }),
  ]);
  if (!user) {
    throw new BookingConflictError("AUTH", "เซสชันหมดอายุ กรุณาออกจากระบบแล้วเข้าสู่ระบบใหม่");
  }
  if (!camp) throw new BookingConflictError("INVALID", "ไม่พบที่พัก");

  const [seasonRows, ratePlan] = await Promise.all([
    prisma.seasonRate.findMany({
      where: { campingSiteId: camp.id, active: true },
      orderBy: { startDate: "asc" },
    }),
    kind === "ROOM" && input.ratePlanId
      ? prisma.ratePlan.findFirst({
          where: { id: input.ratePlanId, campingSiteId: camp.id, active: true },
        })
      : Promise.resolve(null),
  ]);
  if (kind === "ROOM" && input.ratePlanId && !ratePlan) {
    throw new BookingConflictError("INVALID", "แพ็กเกจที่เลือกไม่พร้อมให้บริการ");
  }
  const seasons = seasonRows.map(mapSeason);
  const lines = resolveEquipmentLines(input.equipment ?? [], nights);

  return prisma.$transaction(async (tx) => {
    let pricePerNight = 0;
    let subtotal = 0;
    let ratePlanTotal = 0;
    let plotRows: DbPlot[] = [];
    const roomLines: { roomId: string; guests: number; price: number }[] = [];

    if (kind === "CAMPING") {
      plotRows = await tx.campingPlot.findMany({
        where: { id: { in: plotIds }, campingSiteId: camp.id },
      });
      if (plotRows.length !== plotIds.length) {
        throw new BookingConflictError("INVALID", "พบแปลงที่ไม่ถูกต้อง");
      }
      const closed = plotRows.find(
        (p) => p.status === "MAINTENANCE" || p.status === "BOOKED",
      );
      if (closed) {
        throw new BookingConflictError(
          "PLOT_CLOSED",
          `พื้นที่ ${closed.name} ไม่พร้อมให้จอง`,
        );
      }
      const block = await tx.dateBlock.findFirst({
        where: {
          ...blockWhere(camp.id, from, to),
          roomId: null,
          OR: [{ plotId: null }, { plotId: { in: plotIds } }],
        },
      });
      if (block) {
        throw new BookingConflictError(
          "PLOT_CLOSED",
          `ลานปิดให้บริการในช่วงวันนี้${block.reason ? ` (${block.reason})` : ""}`,
        );
      }
      const clashes = await tx.bookingPlot.findMany({
        where: {
          plotId: { in: plotIds },
          booking: holdingWhere(from, to),
        },
        include: { plot: true },
      });
      if (clashes.length) {
        throw new BookingConflictError(
          "PLOT_TAKEN",
          `พื้นที่ ${clashes[0].plot.name} ถูกจองในช่วงวันนี้แล้ว`,
        );
      }
      const q = quotePlots(plotRows, input.checkIn, input.checkOut, seasons);
      pricePerNight = q.pricePerNight;
      subtotal = q.subtotal;
    } else {
      const rooms = await tx.room.findMany({
        where: { id: { in: roomReqs.map((r) => r.id) }, campingSiteId: camp.id },
      });
      if (rooms.length !== roomReqs.length) {
        throw new BookingConflictError("INVALID", "พบห้องพักที่ไม่ถูกต้อง");
      }
      const inactive = rooms.find((r) => r.status !== "ACTIVE");
      if (inactive) {
        throw new BookingConflictError(
          "PLOT_CLOSED",
          `${inactive.name} ปิดให้บริการชั่วคราว`,
        );
      }
      const blocked = await unavailableRoomIds(tx, camp.id, from, to);
      if (blocked === "ALL") {
        throw new BookingConflictError("ROOM_TAKEN", "ที่พักปิดให้บริการในช่วงวันนี้");
      }
      const taken = rooms.find((r) => blocked.has(r.id));
      if (taken) {
        throw new BookingConflictError(
          "ROOM_TAKEN",
          `${taken.name} ไม่ว่างในช่วงวันนี้แล้ว`,
        );
      }
      for (const req of roomReqs) {
        const room = rooms.find((r) => r.id === req.id)!;
        const guests = Math.round(req.guests);
        if (!(guests >= 1 && guests <= room.maxGuests)) {
          throw new BookingConflictError(
            "INVALID",
            `${room.name} รองรับ 1–${room.maxGuests} คน`,
          );
        }
        const q = quoteRoom({
          room,
          guests,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          seasons,
          ratePlan,
        });
        roomLines.push({ roomId: room.id, guests, price: q.price });
        subtotal += q.price;
        ratePlanTotal += q.ratePlanTotal;
        pricePerNight += room.price;
      }
    }

    for (const line of lines) {
      const stockRow = await tx.campEquipmentStock.findUnique({
        where: {
          campingSiteId_equipmentId: {
            campingSiteId: camp.id,
            equipmentId: line.id,
          },
        },
      });
      const stock =
        stockRow?.quantity ?? DEFAULT_EQUIPMENT_STOCK[line.id] ?? 0;
      const used = await tx.bookingEquipment.aggregate({
        where: {
          equipmentId: line.id,
          booking: { campingSiteId: camp.id, ...holdingWhere(from, to) },
        },
        _sum: { qty: true },
      });
      const reserved = used._sum.qty ?? 0;
      if (reserved + line.qty > stock) {
        throw new BookingConflictError(
          "EQUIPMENT_UNAVAILABLE",
          `${line.name} เหลือไม่พอในช่วงวันนี้ (ว่าง ${Math.max(0, stock - reserved)} ชิ้น)`,
        );
      }
    }

    const equipmentTotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const serviceFee = Math.max(0, input.serviceFee ?? SERVICE_FEE);
    const total = subtotal + ratePlanTotal + equipmentTotal + serviceFee;
    const guests =
      kind === "ROOM"
        ? roomLines.reduce((s, r) => s + r.guests, 0)
        : Math.max(1, Math.round(input.guests || 1));
    const now = new Date();

    const created = await tx.booking.create({
      data: {
        code: makeBookingCode(input.checkIn, kind),
        userId: input.userId,
        campingSiteId: camp.id,
        kind,
        source: input.source ?? "ONLINE",
        checkIn: from,
        checkOut: to,
        nights,
        guests,
        tents: kind === "ROOM" ? 0 : Math.max(0, Math.round(input.tents ?? 1)),
        pricePerNight,
        subtotal,
        equipmentTotal,
        ratePlanId: ratePlan?.id,
        ratePlanName: ratePlan?.name,
        ratePlanTotal,
        serviceFee,
        total,
        status: input.paidWith ? "CONFIRMED" : (input.status ?? "PENDING"),
        contactName: input.contact.name.trim(),
        contactPhone: input.contact.phone.trim(),
        contactEmail: input.contact.email?.trim() ?? "",
        note: input.contact.note,
        adminNote: input.adminNote,
        plots: {
          create: plotRows.map((p) => ({ plotId: p.id, price: p.price })),
        },
        rooms: { create: roomLines },
        equipment: {
          create: lines.map((l) => ({
            equipmentId: l.id,
            name: l.name,
            qty: l.qty,
            unitPrice: l.unitPrice,
            billing: l.billing,
            lineTotal: l.lineTotal,
          })),
        },
        ...(input.paidWith
          ? {
              payment: {
                create: {
                  method: input.paidWith,
                  amount: total,
                  status: "PAID",
                  reference: makeReference(),
                  paidAt: now,
                  verifiedAt: now,
                  verifiedBy: input.actorId,
                },
              },
            }
          : {}),
      },
      include: bookingInclude,
    });
    return mapBooking(created);
  }, TX_OPTIONS);
}

/** Re-checks that a booking's plots/rooms are still free (e.g. after its hold expired). */
async function assertStillAvailable(bookingId: string) {
  const b = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { plots: { include: { plot: true } }, rooms: { include: { room: true } } },
  });
  if (!b) throw new BookingConflictError("INVALID", "ไม่พบการจอง");
  if (b.kind === "ROOM") {
    const blocked = await unavailableRoomIds(
      prisma,
      b.campingSiteId,
      b.checkIn,
      b.checkOut,
      b.id,
    );
    const taken =
      blocked === "ALL"
        ? b.rooms[0]
        : b.rooms.find((r) => blocked.has(r.roomId));
    if (taken) {
      throw new BookingConflictError(
        "ROOM_TAKEN",
        `${taken.room.name} ถูกจองไปแล้วในช่วงวันนี้ กรุณาจองใหม่`,
      );
    }
    return;
  }
  const clash = await prisma.bookingPlot.findFirst({
    where: {
      plotId: { in: b.plots.map((p) => p.plotId) },
      booking: { id: { not: b.id }, ...holdingWhere(b.checkIn, b.checkOut) },
    },
    include: { plot: true },
  });
  if (clash) {
    throw new BookingConflictError(
      "PLOT_TAKEN",
      `พื้นที่ ${clash.plot.name} ถูกจองไปแล้วในช่วงวันนี้ กรุณาจองใหม่`,
    );
  }
}

export async function updateBookingStatus(id: string, status: BookingStatus) {
  const existing = await prisma.booking.findFirst({
    where: { OR: [{ id }, { code: id }] },
  });
  if (!existing) return null;
  await prisma.booking.update({
    where: { id: existing.id },
    data: { status },
  });
  return getBooking(existing.id);
}

const MAX_SLIP_LENGTH = 3_000_000;

export async function createPayment(
  bookingId: string,
  method: PaymentMethod,
  opts: { slipImage?: string } = {},
): Promise<Payment> {
  const booking = await prisma.booking.findFirst({
    where: { OR: [{ id: bookingId }, { code: bookingId }] },
  });
  if (!booking) throw new BookingConflictError("INVALID", "ไม่พบการจอง");
  if (booking.status === "CANCELLED") {
    throw new BookingConflictError("INVALID", "การจองนี้ถูกยกเลิกแล้ว");
  }
  if (booking.status === "CONFIRMED" || booking.status === "COMPLETED") {
    throw new BookingConflictError("INVALID", "การจองนี้ชำระเงินแล้ว");
  }

  if (method === "CARD") {
    if (!DEMO_PAYMENT) {
      throw new BookingConflictError("INVALID", "ช่องทางนี้ยังไม่เปิดใช้งาน");
    }
  } else if (method === "QR" || method === "TRANSFER") {
    const slip = opts.slipImage ?? "";
    if (!slip.startsWith("data:image/")) {
      throw new BookingConflictError("INVALID", "กรุณาแนบสลิปการโอนเงิน");
    }
    if (slip.length > MAX_SLIP_LENGTH) {
      throw new BookingConflictError("INVALID", "ไฟล์สลิปใหญ่เกินไป");
    }
  } else {
    throw new BookingConflictError("INVALID", "ช่องทางชำระเงินไม่ถูกต้อง");
  }

  await assertStillAvailable(booking.id);

  const demo = method === "CARD";
  const now = new Date();
  const data = {
    method,
    amount: booking.total,
    status: demo ? ("PAID" as const) : ("PENDING" as const),
    slipImage: demo ? null : opts.slipImage,
    note: null,
    paidAt: demo ? now : null,
    verifiedAt: null,
    verifiedBy: null,
  };
  const payment = await prisma.payment.upsert({
    where: { bookingId: booking.id },
    create: { bookingId: booking.id, reference: makeReference(), ...data },
    update: data,
    omit: { slipImage: true },
  });
  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: demo ? "CONFIRMED" : "VERIFYING" },
  });
  return mapPayment(payment, !demo);
}

export async function getPaymentSlip(bookingId: string) {
  const row = await prisma.payment.findUnique({
    where: { bookingId },
    select: { slipImage: true },
  });
  return row?.slipImage ?? null;
}

export async function verifyPayment(
  bookingId: string,
  approve: boolean,
  opts: { note?: string; actorId?: string } = {},
) {
  const payment = await prisma.payment.findUnique({
    where: { bookingId },
    select: { id: true, status: true },
  });
  if (!payment) throw new BookingConflictError("INVALID", "ยังไม่มีการแจ้งชำระเงิน");
  const now = new Date();
  if (approve) {
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          paidAt: now,
          verifiedAt: now,
          verifiedBy: opts.actorId,
          note: opts.note ?? null,
        },
      }),
      prisma.booking.update({
        where: { id: bookingId },
        data: { status: "CONFIRMED" },
      }),
    ]);
  } else {
    await prisma.$transaction([
      prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: "FAILED",
          verifiedAt: now,
          verifiedBy: opts.actorId,
          note: opts.note || "สลิปไม่ถูกต้อง",
        },
      }),
      prisma.booking.update({
        where: { id: bookingId },
        data: { status: "PENDING" },
      }),
    ]);
  }
  return getBooking(bookingId);
}

export type AdminBookingAction =
  | { action: "confirm" }
  | { action: "cancel" }
  | { action: "checkin" }
  | { action: "checkout" }
  | { action: "mark-paid"; method: PaymentMethod }
  | { action: "note"; adminNote: string };

export async function adminUpdateBooking(
  id: string,
  input: AdminBookingAction,
  actorId?: string,
) {
  const b = await prisma.booking.findFirst({
    where: { OR: [{ id }, { code: id }] },
  });
  if (!b) return null;
  const now = new Date();
  switch (input.action) {
    case "confirm": {
      if (b.status === "CANCELLED" || b.status === "PENDING") {
        await assertStillAvailable(b.id);
      }
      await prisma.booking.update({
        where: { id: b.id },
        data: { status: "CONFIRMED" },
      });
      break;
    }
    case "cancel":
      await prisma.booking.update({
        where: { id: b.id },
        data: { status: "CANCELLED" },
      });
      break;
    case "checkin":
      if (b.status !== "CONFIRMED") {
        throw new BookingConflictError(
          "INVALID",
          "ต้องยืนยันการชำระเงินก่อนเช็คอิน",
        );
      }
      await prisma.booking.update({
        where: { id: b.id },
        data: { checkedInAt: now },
      });
      break;
    case "checkout":
      await prisma.booking.update({
        where: { id: b.id },
        data: {
          checkedInAt: b.checkedInAt ?? now,
          checkedOutAt: now,
          status: "COMPLETED",
        },
      });
      break;
    case "mark-paid": {
      if (b.status === "PENDING" || b.status === "CANCELLED") {
        await assertStillAvailable(b.id);
      }
      const data = {
        method: input.method,
        amount: b.total,
        status: "PAID" as const,
        paidAt: now,
        verifiedAt: now,
        verifiedBy: actorId,
      };
      await prisma.$transaction([
        prisma.payment.upsert({
          where: { bookingId: b.id },
          create: { bookingId: b.id, reference: makeReference(), ...data },
          update: data,
        }),
        prisma.booking.update({
          where: { id: b.id },
          data: { status: "CONFIRMED" },
        }),
      ]);
      break;
    }
    case "note":
      await prisma.booking.update({
        where: { id: b.id },
        data: { adminNote: input.adminNote },
      });
      break;
  }
  return getBooking(b.id);
}

function normalizePlotStatus(status: PlotStatus): "AVAILABLE" | "BOOKED" | "MAINTENANCE" {
  if (status === "MAINTENANCE") return "MAINTENANCE";
  if (status === "BOOKED") return "BOOKED";
  return "AVAILABLE";
}

export async function upsertPlot(plot: CampingPlot) {
  const status = normalizePlotStatus(plot.status);
  await prisma.campingPlot.upsert({
    where: { id: plot.id },
    create: {
      id: plot.id,
      campingSiteId: plot.campingSiteId,
      name: plot.name,
      zone: plot.zone,
      latitude: plot.latitude,
      longitude: plot.longitude,
      positionX: plot.positionX,
      positionY: plot.positionY,
      positionZ: plot.positionZ,
      rotationY: plot.rotationY,
      width: plot.width,
      depth: plot.depth,
      price: plot.price,
      capacity: plot.capacity,
      tentCapacity: plot.tentCapacity,
      status,
      terrainType: plot.terrainType,
      viewType: plot.viewType,
      polygon: plot.polygon,
      amenities: {
        create: plot.amenities.map((key) => ({ amenityKey: key })),
      },
    },
    update: {
      name: plot.name,
      zone: plot.zone,
      latitude: plot.latitude,
      longitude: plot.longitude,
      positionX: plot.positionX,
      positionY: plot.positionY,
      positionZ: plot.positionZ,
      rotationY: plot.rotationY,
      width: plot.width,
      depth: plot.depth,
      price: plot.price,
      capacity: plot.capacity,
      tentCapacity: plot.tentCapacity,
      status,
      terrainType: plot.terrainType,
      viewType: plot.viewType,
      polygon: plot.polygon,
    },
  });
  const saved = await getPlot(plot.id);
  return saved!;
}

export async function deletePlot(plotId: string) {
  await prisma.plotAmenity.deleteMany({ where: { plotId } });
  await prisma.campingPlot.delete({ where: { id: plotId } }).catch(() => null);
  return { ok: true };
}

export async function upsertMapObject(o: MapObject) {
  const row = await prisma.mapObject.upsert({
    where: { id: o.id },
    create: {
      id: o.id,
      campingSiteId: o.campingSiteId,
      type: o.type,
      label: o.label,
      positionX: o.positionX,
      positionZ: o.positionZ,
      rotationY: o.rotationY,
      scale: o.scale,
    },
    update: {
      type: o.type,
      label: o.label,
      positionX: o.positionX,
      positionZ: o.positionZ,
      rotationY: o.rotationY,
      scale: o.scale,
    },
  });
  return mapObject(row);
}

export async function deleteMapObject(id: string) {
  await prisma.mapObject.delete({ where: { id } }).catch(() => null);
  return { ok: true };
}

function campContactData(camp: CampingSite) {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : null);
  return {
    promptPayId: clean(camp.payment?.promptPayId),
    bankName: clean(camp.payment?.bankName),
    bankAccountName: clean(camp.payment?.bankAccountName),
    bankAccountNo: clean(camp.payment?.bankAccountNo),
    contactPhone: clean(camp.contactPhone),
    lineId: clean(camp.lineId),
  };
}

export async function upsertCamp(camp: CampingSite) {
  await prisma.campingSite.upsert({
    where: { id: camp.id },
    create: {
      id: camp.id,
      slug: camp.slug,
      name: camp.name,
      nameEn: camp.nameEn,
      tagline: camp.tagline,
      description: camp.description,
      province: camp.province,
      district: camp.district,
      address: camp.address,
      latitude: camp.latitude,
      longitude: camp.longitude,
      distanceKm: camp.distanceKm,
      elevation: camp.elevation,
      rating: camp.rating,
      reviewCount: camp.reviewCount,
      priceFrom: camp.priceFrom,
      images: camp.images,
      checkIn: camp.checkIn,
      checkOut: camp.checkOut,
      rules: camp.rules,
      world: camp.world as object,
      ...campContactData(camp),
    },
    update: {
      slug: camp.slug,
      name: camp.name,
      nameEn: camp.nameEn,
      tagline: camp.tagline,
      description: camp.description,
      province: camp.province,
      district: camp.district,
      address: camp.address,
      latitude: camp.latitude,
      longitude: camp.longitude,
      distanceKm: camp.distanceKm,
      elevation: camp.elevation,
      rating: camp.rating,
      reviewCount: camp.reviewCount,
      priceFrom: camp.priceFrom,
      images: camp.images,
      checkIn: camp.checkIn,
      checkOut: camp.checkOut,
      rules: camp.rules,
      world: camp.world as object,
      ...campContactData(camp),
    },
  });
  await prisma.siteAmenity.deleteMany({ where: { siteId: camp.id } });
  if (camp.amenities.length) {
    await prisma.siteAmenity.createMany({
      data: camp.amenities.map((key) => ({
        siteId: camp.id,
        amenityKey: key,
      })),
    });
  }
  const saved = await getCamp(camp.id);
  return saved!;
}

export async function deleteCamp(id: string) {
  await prisma.campingSite.delete({ where: { id } }).catch(async () => {
    const camp = await prisma.campingSite.findFirst({
      where: { OR: [{ id }, { slug: id }] },
    });
    if (camp) await prisma.campingSite.delete({ where: { id: camp.id } });
  });
  return { ok: true };
}

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
}) {
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      password: input.passwordHash,
      phone: input.phone,
      role: "USER",
      avatarUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(
        input.email,
      )}&backgroundColor=d6e4d8,e3d8bf`,
    },
  });
}

export async function updateUser(
  id: string,
  patch: { name?: string; phone?: string; email?: string },
) {
  return prisma.user.update({
    where: { id },
    data: {
      ...(patch.name ? { name: patch.name } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.email ? { email: patch.email.toLowerCase() } : {}),
    },
  });
}

/* ------------------------------------------------------- Admin: stay setup */

function clampInt(v: unknown, min: number, max: number, fallback: number) {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function assertIsoDate(v: string | undefined, label: string) {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v.slice(0, 10))) {
    throw new BookingConflictError("INVALID", `${label} ไม่ถูกต้อง`);
  }
  return asDate(v);
}

export async function listRooms(campId: string) {
  const camp = await getCamp(campId);
  if (!camp) return [];
  return (await campRoomRows(camp.id, true)).map(mapRoom);
}

export async function upsertRoom(
  room: Partial<Room> & { campingSiteId: string; name: string; price: number },
) {
  if (!room.name?.trim()) {
    throw new BookingConflictError("INVALID", "กรอกชื่อห้อง");
  }
  const baseGuests = clampInt(room.baseGuests, 1, 50, 2);
  const data = {
    name: room.name.trim(),
    description: room.description ?? "",
    bedType: room.bedType?.trim() || "เตียงคู่",
    baseGuests,
    maxGuests: Math.max(baseGuests, clampInt(room.maxGuests, 1, 50, baseGuests)),
    price: clampInt(room.price, 0, 1_000_000, 0),
    extraGuestFee: clampInt(room.extraGuestFee, 0, 100_000, 0),
    images: (room.images ?? []).filter(Boolean),
    amenities: (room.amenities ?? []).filter(Boolean),
    status: room.status ?? "ACTIVE",
    sortOrder: clampInt(room.sortOrder, -1000, 1000, 0),
  };
  const row = room.id
    ? await prisma.room.update({ where: { id: room.id }, data })
    : await prisma.room.create({
        data: { ...data, campingSiteId: room.campingSiteId },
      });
  return mapRoom(row);
}

/** Rooms with booking history are hidden instead of deleted. */
export async function deleteRoom(id: string) {
  const used = await prisma.bookingRoom.count({ where: { roomId: id } });
  if (used) {
    await prisma.room.update({ where: { id }, data: { status: "HIDDEN" } });
    return { ok: true, hidden: true };
  }
  await prisma.room.delete({ where: { id } }).catch(() => null);
  return { ok: true, hidden: false };
}

export async function listRatePlans(campId: string) {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const rows = await prisma.ratePlan.findMany({
    where: { campingSiteId: camp.id },
    orderBy: [{ sortOrder: "asc" }, { pricePerNight: "asc" }],
  });
  return rows.map(mapRatePlan);
}

export async function upsertRatePlan(
  plan: Partial<RatePlan> & { campingSiteId: string; name: string },
) {
  if (!plan.name?.trim()) {
    throw new BookingConflictError("INVALID", "กรอกชื่อแพ็กเกจ");
  }
  const data = {
    name: plan.name.trim(),
    description: plan.description ?? "",
    pricePerNight: clampInt(plan.pricePerNight, 0, 1_000_000, 0),
    pricePerStay: clampInt(plan.pricePerStay, 0, 1_000_000, 0),
    active: plan.active ?? true,
    sortOrder: clampInt(plan.sortOrder, -1000, 1000, 0),
  };
  const row = plan.id
    ? await prisma.ratePlan.update({ where: { id: plan.id }, data })
    : await prisma.ratePlan.create({
        data: { ...data, campingSiteId: plan.campingSiteId },
      });
  return mapRatePlan(row);
}

export async function deleteRatePlan(id: string) {
  await prisma.ratePlan.delete({ where: { id } }).catch(() => null);
  return { ok: true };
}

export async function listSeasons(campId: string) {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const rows = await prisma.seasonRate.findMany({
    where: { campingSiteId: camp.id },
    orderBy: { startDate: "asc" },
  });
  return rows.map(mapSeason);
}

export async function upsertSeason(
  season: Partial<SeasonRate> & { campingSiteId: string; name: string },
) {
  if (!season.name?.trim()) {
    throw new BookingConflictError("INVALID", "กรอกชื่อช่วงราคา");
  }
  const startDate = assertIsoDate(season.startDate, "วันเริ่ม");
  const endDate = assertIsoDate(season.endDate, "วันสิ้นสุด");
  if (endDate < startDate) {
    throw new BookingConflictError("INVALID", "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
  }
  const data = {
    name: season.name.trim(),
    startDate,
    endDate,
    target: season.target ?? "ALL",
    percent: clampInt(season.percent, -90, 500, 0),
    active: season.active ?? true,
  };
  const row = season.id
    ? await prisma.seasonRate.update({ where: { id: season.id }, data })
    : await prisma.seasonRate.create({
        data: { ...data, campingSiteId: season.campingSiteId },
      });
  return mapSeason(row);
}

export async function deleteSeason(id: string) {
  await prisma.seasonRate.delete({ where: { id } }).catch(() => null);
  return { ok: true };
}

export async function listBlocks(campId: string, from?: string, to?: string) {
  const camp = await getCamp(campId);
  if (!camp) return [];
  const rows = await prisma.dateBlock.findMany({
    where: {
      campingSiteId: camp.id,
      ...(from ? { endDate: { gt: asDate(from) } } : {}),
      ...(to ? { startDate: { lt: asDate(to) } } : {}),
    },
    orderBy: { startDate: "asc" },
  });
  return rows.map(mapBlock);
}

export async function createBlock(input: {
  campingSiteId: string;
  roomId?: string;
  plotId?: string;
  startDate: string;
  endDate: string;
  reason?: string;
}) {
  const startDate = assertIsoDate(input.startDate, "วันเริ่ม");
  const endDate = assertIsoDate(input.endDate, "วันสิ้นสุด");
  if (endDate <= startDate) {
    throw new BookingConflictError("INVALID", "วันเปิดอีกครั้งต้องอยู่หลังวันเริ่มปิด");
  }
  const row = await prisma.dateBlock.create({
    data: {
      campingSiteId: input.campingSiteId,
      roomId: input.roomId || null,
      plotId: input.roomId ? null : input.plotId || null,
      startDate,
      endDate,
      reason: input.reason?.trim() ?? "",
    },
  });
  return mapBlock(row);
}

export async function deleteBlock(id: string) {
  await prisma.dateBlock.delete({ where: { id } }).catch(() => null);
  return { ok: true };
}

/* ------------------------------------------------- Admin: calendar & stats */

export interface CalendarBooking {
  id: string;
  code: string;
  kind: BookingKind;
  status: BookingStatus;
  contactName: string;
  checkIn: string;
  checkOut: string;
  roomIds: string[];
  plotIds: string[];
  checkedInAt?: string;
}

export async function getCalendar(campId: string, from: string, days: number) {
  const camp = await getCamp(campId);
  if (!camp) return null;
  const start = asDate(from);
  const end = new Date(start.getTime() + days * 86_400_000);
  const [rooms, plots, bookings, blocks] = await Promise.all([
    campRoomRows(camp.id, false),
    prisma.campingPlot.findMany({
      where: { campingSiteId: camp.id },
      select: { id: true, name: true, zone: true, status: true },
      orderBy: { name: "asc" },
    }),
    prisma.booking.findMany({
      where: { campingSiteId: camp.id, ...holdingWhere(start, end) },
      select: {
        id: true,
        code: true,
        kind: true,
        status: true,
        contactName: true,
        checkIn: true,
        checkOut: true,
        checkedInAt: true,
        rooms: { select: { roomId: true } },
        plots: { select: { plotId: true } },
      },
      orderBy: { checkIn: "asc" },
    }),
    prisma.dateBlock.findMany({
      where: blockWhere(camp.id, start, end),
      orderBy: { startDate: "asc" },
    }),
  ]);
  return {
    camp: { id: camp.id, name: camp.name, slug: camp.slug },
    rooms: rooms.map(mapRoom),
    plots,
    bookings: bookings.map<CalendarBooking>((b) => ({
      id: b.id,
      code: b.code,
      kind: b.kind,
      status: b.status,
      contactName: b.contactName,
      checkIn: isoDate(b.checkIn),
      checkOut: isoDate(b.checkOut),
      roomIds: b.rooms.map((r) => r.roomId),
      plotIds: b.plots.map((p) => p.plotId),
      checkedInAt: b.checkedInAt?.toISOString(),
    })),
    blocks: blocks.map(mapBlock),
  };
}

/** Calendar date in Thailand (UTC+7), as YYYY-MM-DD. */
export function bangkokToday() {
  return new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
}

function bangkokDayRange(day: string) {
  const start = new Date(`${day}T00:00:00+07:00`);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

export async function getAdminOverview(campId?: string) {
  const today = bangkokToday();
  const todayDate = asDate(today);
  const tomorrow = new Date(todayDate.getTime() + 86_400_000);
  const siteWhere = campId ? { campingSiteId: campId } : {};
  const weekStart = bangkokDayRange(
    new Date(todayDate.getTime() - 6 * 86_400_000).toISOString().slice(0, 10),
  ).start;
  const monthStart = new Date(`${today.slice(0, 7)}-01T00:00:00+07:00`);

  const [arrivals, departures, inHouse, verifying, tonight, rooms, plots, payments, created] =
    await Promise.all([
      prisma.booking.findMany({
        where: {
          ...siteWhere,
          checkIn: todayDate,
          status: { in: ["PENDING", "VERIFYING", "CONFIRMED"] },
        },
        include: bookingInclude,
        orderBy: { createdAt: "asc" },
      }),
      prisma.booking.findMany({
        where: {
          ...siteWhere,
          checkOut: todayDate,
          status: { in: ["CONFIRMED", "COMPLETED"] },
        },
        include: bookingInclude,
        orderBy: { createdAt: "asc" },
      }),
      prisma.booking.count({
        where: {
          ...siteWhere,
          checkedInAt: { not: null },
          checkedOutAt: null,
          status: "CONFIRMED",
        },
      }),
      prisma.booking.findMany({
        where: { ...siteWhere, status: "VERIFYING" },
        include: bookingInclude,
        orderBy: { updatedAt: "asc" },
      }),
      prisma.booking.findMany({
        where: { ...siteWhere, ...holdingWhere(todayDate, tomorrow) },
        select: {
          rooms: { select: { roomId: true } },
          plots: { select: { plotId: true } },
        },
      }),
      prisma.room.count({ where: { ...siteWhere, status: "ACTIVE" } }),
      prisma.campingPlot.count({
        where: { ...siteWhere, status: { not: "MAINTENANCE" } },
      }),
      prisma.payment.findMany({
        where: {
          status: "PAID",
          paidAt: { gte: weekStart < monthStart ? weekStart : monthStart },
          ...(campId ? { booking: { campingSiteId: campId } } : {}),
        },
        select: { amount: true, paidAt: true },
      }),
      prisma.booking.findMany({
        where: { ...siteWhere, createdAt: { gte: weekStart } },
        select: { createdAt: true },
      }),
    ]);

  const dayKey = (d: Date) =>
    new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
  const roomsTonight = new Set(tonight.flatMap((b) => b.rooms.map((r) => r.roomId)));
  const plotsTonight = new Set(tonight.flatMap((b) => b.plots.map((p) => p.plotId)));

  const days = Array.from({ length: 7 }).map((_, i) => {
    const key = new Date(todayDate.getTime() - (6 - i) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return {
      date: key,
      revenue: payments
        .filter((p) => p.paidAt && dayKey(p.paidAt) === key)
        .reduce((s, p) => s + p.amount, 0),
      bookings: created.filter((b) => dayKey(b.createdAt) === key).length,
    };
  });

  return {
    today,
    arrivals: arrivals.map(mapBooking),
    departures: departures.map(mapBooking),
    verifying: verifying.map(mapBooking),
    inHouse,
    rooms: { total: rooms, occupied: roomsTonight.size },
    plots: { total: plots, occupied: plotsTonight.size },
    revenueToday: days[6].revenue,
    revenueMonth: payments
      .filter((p) => p.paidAt && p.paidAt >= monthStart)
      .reduce((s, p) => s + p.amount, 0),
    days,
  };
}

export async function getMonthlyReport(month: string, campId?: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new BookingConflictError("INVALID", "เดือนไม่ถูกต้อง");
  }
  const [y, m] = month.split("-").map(Number);
  const monthStart = new Date(Date.UTC(y, m - 1, 1));
  const monthEnd = new Date(Date.UTC(y, m, 1));
  const daysInMonth = Math.round(
    (monthEnd.getTime() - monthStart.getTime()) / 86_400_000,
  );
  const siteWhere = campId ? { campingSiteId: campId } : {};
  const payStart = new Date(`${month}-01T00:00:00+07:00`);
  const payEnd = new Date(
    `${monthEnd.toISOString().slice(0, 7)}-01T00:00:00+07:00`,
  );

  const [stays, createdInMonth, payments, rooms, plotCount] = await Promise.all([
    prisma.booking.findMany({
      where: {
        ...siteWhere,
        status: { in: ["CONFIRMED", "COMPLETED"] },
        checkIn: { lt: monthEnd },
        checkOut: { gt: monthStart },
      },
      select: {
        checkIn: true,
        checkOut: true,
        rooms: { select: { roomId: true } },
        plots: { select: { plotId: true } },
      },
    }),
    prisma.booking.findMany({
      where: { ...siteWhere, createdAt: { gte: payStart, lt: payEnd } },
      select: {
        status: true,
        source: true,
        kind: true,
        total: true,
        ratePlanName: true,
        guests: true,
      },
    }),
    prisma.payment.findMany({
      where: {
        status: "PAID",
        paidAt: { gte: payStart, lt: payEnd },
        ...(campId ? { booking: { campingSiteId: campId } } : {}),
      },
      select: { amount: true, method: true, paidAt: true },
    }),
    prisma.room.findMany({
      where: { ...siteWhere, status: { not: "HIDDEN" } },
      select: { id: true, name: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.campingPlot.count({ where: siteWhere }),
  ]);

  const nightsInMonth = (checkIn: Date, checkOut: Date) => {
    const s = Math.max(checkIn.getTime(), monthStart.getTime());
    const e = Math.min(checkOut.getTime(), monthEnd.getTime());
    return Math.max(0, Math.round((e - s) / 86_400_000));
  };

  const roomNights = new Map<string, number>();
  let plotNights = 0;
  const dailyRooms = Array.from({ length: daysInMonth }, () => 0);
  for (const b of stays) {
    const n = nightsInMonth(b.checkIn, b.checkOut);
    for (const r of b.rooms) {
      roomNights.set(r.roomId, (roomNights.get(r.roomId) ?? 0) + n);
    }
    plotNights += n * b.plots.length;
    if (b.rooms.length) {
      for (let d = 0; d < daysInMonth; d++) {
        const t = monthStart.getTime() + d * 86_400_000;
        if (b.checkIn.getTime() <= t && t < b.checkOut.getTime()) {
          dailyRooms[d] += b.rooms.length;
        }
      }
    }
  }

  const live = createdInMonth.filter((b) => b.status !== "CANCELLED");
  const group = <K extends string>(key: (b: (typeof live)[number]) => K) => {
    const map = new Map<K, { count: number; total: number }>();
    for (const b of live) {
      const k = key(b);
      const cur = map.get(k) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += b.total;
      map.set(k, cur);
    }
    return [...map.entries()]
      .map(([k, v]) => ({ key: k, ...v }))
      .sort((a, b) => b.total - a.total);
  };

  const byMethod = new Map<string, number>();
  for (const p of payments) {
    byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount);
  }
  const dayKey = (d: Date) =>
    new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

  const totalRoomNights = [...roomNights.values()].reduce((s, n) => s + n, 0);
  return {
    month,
    daysInMonth,
    revenue: payments.reduce((s, p) => s + p.amount, 0),
    bookings: live.length,
    cancelled: createdInMonth.length - live.length,
    guests: live.reduce((s, b) => s + b.guests, 0),
    roomOccupancy: rooms.length
      ? Math.round((totalRoomNights / (rooms.length * daysInMonth)) * 100)
      : 0,
    plotOccupancy: plotCount
      ? Math.round((plotNights / (plotCount * daysInMonth)) * 100)
      : 0,
    rooms: rooms.map((r) => {
      const n = roomNights.get(r.id) ?? 0;
      return {
        id: r.id,
        name: r.name,
        nights: n,
        occupancy: Math.round((n / daysInMonth) * 100),
      };
    }),
    bySource: group((b) => b.source),
    byKind: group((b) => b.kind),
    byRatePlan: group((b) => (b.ratePlanName ?? "-") as string),
    byMethod: [...byMethod.entries()].map(([key, total]) => ({ key, total })),
    daily: Array.from({ length: daysInMonth }).map((_, d) => {
      const date = new Date(monthStart.getTime() + d * 86_400_000)
        .toISOString()
        .slice(0, 10);
      return {
        date,
        revenue: payments
          .filter((p) => p.paidAt && dayKey(p.paidAt) === date)
          .reduce((s, p) => s + p.amount, 0),
        rooms: dailyRooms[d],
      };
    }),
  };
}