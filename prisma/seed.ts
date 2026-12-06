import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { AMENITIES } from "../src/lib/data/amenities";
import { CAMPS, MAP_OBJECTS, PLOTS, REVIEWS } from "../src/lib/data/camps";
import {
  DEFAULT_EQUIPMENT_STOCK,
  EQUIPMENT,
} from "../src/lib/data/equipment";
import { seedStay } from "./stay";

const prisma = new PrismaClient();

async function main() {
  await prisma.bookingEquipment.deleteMany();
  await prisma.bookingPlot.deleteMany();
  await prisma.bookingRoom.deleteMany();
  await prisma.dateBlock.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.review.deleteMany();
  await prisma.plotAmenity.deleteMany();
  await prisma.siteAmenity.deleteMany();
  await prisma.campEquipmentStock.deleteMany();
  await prisma.mapObject.deleteMany();
  await prisma.campingPlot.deleteMany();
  await prisma.campingSite.deleteMany();
  await prisma.amenity.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  await prisma.amenity.createMany({
    data: AMENITIES.map((a) => ({
      key: a.key,
      label: a.label,
      icon: a.icon,
    })),
  });

  const password = await hash("camp1234", 10);
  const adminPassword = await hash("admin1234", 10);

  await prisma.user.createMany({
    data: [
      {
        id: "u_demo",
        name: "ธนกร ใจดี",
        email: "demo@campmap.app",
        password,
        phone: "081-234-5678",
        role: "USER",
        avatarUrl:
          "https://api.dicebear.com/9.x/notionists/svg?seed=camper&backgroundColor=d6e4d8",
      },
      {
        id: "u_admin",
        name: "ผู้ดูแลระบบ",
        email: "admin@campmap.app",
        password: adminPassword,
        phone: "02-000-1234",
        role: "ADMIN",
        avatarUrl:
          "https://api.dicebear.com/9.x/notionists/svg?seed=ranger&backgroundColor=e3d8bf",
      },
    ],
  });

  for (const camp of CAMPS) {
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
  }

  for (const plot of PLOTS) {
    const status =
      plot.status === "MAINTENANCE" ? "MAINTENANCE" : "AVAILABLE";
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
        status,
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
    data: MAP_OBJECTS.map((o) => ({
      id: o.id,
      campingSiteId: o.campingSiteId,
      type: o.type,
      label: o.label,
      positionX: o.positionX,
      positionZ: o.positionZ,
      rotationY: o.rotationY,
      scale: o.scale,
    })),
  });

  await prisma.review.createMany({
    data: REVIEWS.map((r) => ({
      id: r.id,
      campingSiteId: r.campingSiteId,
      author: r.author,
      avatar: r.avatar,
      rating: r.rating,
      comment: r.comment,
      createdAt: new Date(r.date),
    })),
  });

  const stay = await seedStay(prisma);

  console.log(
    `Seeded ${CAMPS.length} camps, ${PLOTS.length} plots, ${MAP_OBJECTS.length} objects, ${stay.rooms} rooms`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  });
