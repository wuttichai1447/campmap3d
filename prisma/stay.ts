import type { PrismaClient } from "@prisma/client";
import { CAMPS, MAP_OBJECTS, PLOTS } from "../src/lib/data/camps";
import {
  DEFAULT_EQUIPMENT_STOCK,
  EQUIPMENT,
} from "../src/lib/data/equipment";
import { RATE_PLANS, ROOMS, SEASONS } from "../src/lib/data/rooms";

const STAY_CAMP_IDS = [...new Set(ROOMS.map((r) => r.campingSiteId))];

/** Adds any missing room-selling sites plus their rooms, packages and seasons. Never overwrites existing rows. */
export async function seedStay(prisma: PrismaClient) {
  for (const id of STAY_CAMP_IDS) {
    const camp = CAMPS.find((c) => c.id === id);
    if (!camp) throw new Error(`Missing camp seed ${id}`);
    if (await prisma.campingSite.findUnique({ where: { id } })) continue;

    await prisma.campingSite.create({
      data: {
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
        amenities: {
          create: camp.amenities.map((key) => ({ amenityKey: key })),
        },
        equipment: {
          create: EQUIPMENT.map((item) => ({
            equipmentId: item.id,
            quantity: DEFAULT_EQUIPMENT_STOCK[item.id] ?? 8,
          })),
        },
      },
    });

    for (const plot of PLOTS.filter((p) => p.campingSiteId === id)) {
      await prisma.campingPlot.create({
        data: {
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
          status: plot.status === "MAINTENANCE" ? "MAINTENANCE" : "AVAILABLE",
          terrainType: plot.terrainType,
          viewType: plot.viewType,
          polygon: plot.polygon,
          amenities: {
            create: plot.amenities.map((key) => ({ amenityKey: key })),
          },
        },
      });
    }

    await prisma.mapObject.createMany({
      data: MAP_OBJECTS.filter((o) => o.campingSiteId === id).map((o) => ({
        id: o.id,
        campingSiteId: o.campingSiteId,
        type: o.type,
        label: o.label,
        positionX: o.positionX,
        positionZ: o.positionZ,
        rotationY: o.rotationY,
        scale: o.scale,
      })),
      skipDuplicates: true,
    });
  }

  const rooms = await prisma.room.createMany({ data: ROOMS, skipDuplicates: true });
  const plans = await prisma.ratePlan.createMany({
    data: RATE_PLANS,
    skipDuplicates: true,
  });
  const seasons = await prisma.seasonRate.createMany({
    data: SEASONS.map((s) => ({
      ...s,
      startDate: new Date(`${s.startDate}T00:00:00.000Z`),
      endDate: new Date(`${s.endDate}T00:00:00.000Z`),
    })),
    skipDuplicates: true,
  });

  return { rooms: rooms.count, ratePlans: plans.count, seasons: seasons.count };
}
