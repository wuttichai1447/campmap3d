import "server-only";

import type {
  AmenityKey,
  Booking,
  BookingStatus,
  CampingPlot,
  CampingSite,
  EquipmentAvailability,
  MapObject,
  Payment,
  PaymentMethod,
  PlotAvailability,
  PlotStatus,
  Review,
  SearchFilters,
  WorldConfig,
} from "@/lib/types";
import {
  BOOKING_HOLD_MINUTES,
  DEFAULT_EQUIPMENT_STOCK,
  EQUIPMENT_MAP,
  resolveEquipmentLines,
} from "@/lib/data/equipment";
import { SERVICE_FEE, nightsBetween } from "@/lib/format";
import { prisma } from "@/lib/db/prisma";
import type {
  Booking as DbBooking,
  BookingEquipment,
  BookingPlot,
  CampingPlot as DbPlot,
  CampingSite as DbCamp,
  MapObject as DbObject,
  Payment as DbPayment,
  PlotAmenity,
  Review as DbReview,
  SiteAmenity,
} from "@prisma/client";

export class BookingConflictError extends Error {
  constructor(
    public code: "PLOT_TAKEN" | "EQUIPMENT_UNAVAILABLE" | "PLOT_CLOSED" | "INVALID",
    message: string,
  ) {
    super(message);
    this.name = "BookingConflictError";
  }
}

const campInclude = {
  amenities: true,
} as const;

const plotInclude = {
  amenities: true,
} as const;

const bookingInclude = {
  plots: { include: { plot: true } },
  equipment: true,
  payment: true,
  site: true,
} as const;

type CampRow = DbCamp & { amenities: SiteAmenity[] };
type PlotRow = DbPlot & { amenities: PlotAmenity[] };
type BookingRow = DbBooking & {
  plots: (BookingPlot & { plot: DbPlot })[];
  equipment: BookingEquipment[];
  payment: DbPayment | null;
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

function mapPayment(row: DbPayment): Payment {
  return {
    id: row.id,
    bookingId: row.bookingId,
    method: row.method,
    amount: row.amount,
    status: row.status,
    reference: row.reference,
    paidAt: row.paidAt?.toISOString(),
  };
}

function mapBooking(row: BookingRow): Booking {
  const images = (row.site.images as string[]) ?? [];
  return {
    id: row.id,
    code: row.code,
    userId: row.userId,
    campingSiteId: row.campingSiteId,
    campName: row.site.name,
    campImage: images[0] ?? "",
    province: row.site.province,
    plotIds: row.plots.map((p) => p.plotId),
    plotNames: row.plots.map((p) => p.plot.name),
    checkIn: isoDate(row.checkIn),
    checkOut: isoDate(row.checkOut),
    nights: row.nights,
    guests: row.guests,
    tents: row.tents,
    pricePerNight: row.pricePerNight,
    subtotal: row.subtotal,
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
      { status: { in: ["CONFIRMED", "COMPLETED"] as BookingStatus[] } },
      { status: "PENDING" as BookingStatus, createdAt: { gte: holdFrom } },
    ],
  };
}

export function makeBookingCode(checkIn: string, seq: number) {
  const d = new Date(checkIn);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate(),
  ).padStart(2, "0")}`;
  return `CAMP-${ymd}-${String(seq).padStart(4, "0")}`;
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
  const held = await prisma.bookingPlot.findMany({
    where: {
      plotId: { in: plots.map((p) => p.id) },
      booking: holdingWhere(from, to),
    },
    select: { plotId: true },
  });
  const taken = new Set(held.map((h) => h.plotId));
  return plots.map((p) => ({
    plotId: p.id,
    status:
      p.status === "MAINTENANCE" || p.status === "BOOKED"
        ? p.status
        : taken.has(p.id)
          ? "BOOKED"
          : "AVAILABLE",
  }));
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

export async function listBookings(userId?: string) {
  const rows = await prisma.booking.findMany({
    where: userId ? { userId } : {},
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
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

export async function createBooking(input: {
  userId: string;
  campingSiteId: string;
  plotIds: string[];
  checkIn: string;
  checkOut: string;
  guests: number;
  tents: number;
  equipment?: { id: string; qty: number }[];
  contact: { name: string; phone: string; email: string; note?: string };
}): Promise<Booking> {
  if (!input.plotIds.length) {
    throw new BookingConflictError("INVALID", "กรุณาเลือกพื้นที่อย่างน้อย 1 แปลง");
  }
  const nights = nightsBetween(input.checkIn, input.checkOut);
  const from = asDate(input.checkIn);
  const to = asDate(input.checkOut);
  const camp = await getCamp(input.campingSiteId);
  if (!camp) throw new BookingConflictError("INVALID", "ไม่พบลานกางเต็นท์");

  const lines = resolveEquipmentLines(input.equipment ?? [], nights);

  return prisma.$transaction(async (tx) => {
    const plots = await tx.campingPlot.findMany({
      where: { id: { in: input.plotIds }, campingSiteId: camp.id },
    });
    if (plots.length !== input.plotIds.length) {
      throw new BookingConflictError("INVALID", "พบแปลงที่ไม่ถูกต้อง");
    }
    const closed = plots.find(
      (p) => p.status === "MAINTENANCE" || p.status === "BOOKED",
    );
    if (closed) {
      throw new BookingConflictError(
        "PLOT_CLOSED",
        `พื้นที่ ${closed.name} ไม่พร้อมให้จอง`,
      );
    }

    const clashes = await tx.bookingPlot.findMany({
      where: {
        plotId: { in: input.plotIds },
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

    const count = await tx.booking.count();
    const pricePerNight = plots.reduce((s, p) => s + p.price, 0);
    const subtotal = pricePerNight * nights;
    const equipmentTotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const total = subtotal + equipmentTotal + SERVICE_FEE;

    const created = await tx.booking.create({
      data: {
        code: makeBookingCode(input.checkIn, count + 1),
        userId: input.userId,
        campingSiteId: camp.id,
        checkIn: from,
        checkOut: to,
        nights,
        guests: input.guests,
        tents: input.tents,
        pricePerNight,
        subtotal,
        equipmentTotal,
        serviceFee: SERVICE_FEE,
        total,
        status: "PENDING",
        contactName: input.contact.name,
        contactPhone: input.contact.phone,
        contactEmail: input.contact.email,
        note: input.contact.note,
        plots: {
          create: plots.map((p) => ({ plotId: p.id, price: p.price })),
        },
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
      },
      include: bookingInclude,
    });
    return mapBooking(created);
  });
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

export async function createPayment(
  bookingId: string,
  method: PaymentMethod,
  amount: number,
): Promise<Payment> {
  const booking = await prisma.booking.findFirst({
    where: { OR: [{ id: bookingId }, { code: bookingId }] },
  });
  if (!booking) throw new BookingConflictError("INVALID", "ไม่พบการจอง");
  if (booking.status === "CANCELLED") {
    throw new BookingConflictError("INVALID", "การจองนี้ถูกยกเลิกแล้ว");
  }

  const payment = await prisma.payment.upsert({
    where: { bookingId: booking.id },
    create: {
      bookingId: booking.id,
      method,
      amount: amount || booking.total,
      status: "PAID",
      reference: `REF${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
      paidAt: new Date(),
    },
    update: {
      method,
      amount: amount || booking.total,
      status: "PAID",
      paidAt: new Date(),
    },
  });
  await prisma.booking.update({
    where: { id: booking.id },
    data: { status: "CONFIRMED" },
  });
  return mapPayment(payment);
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
