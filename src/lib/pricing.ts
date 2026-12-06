import type { PriceTarget, RatePlan, Room, SeasonRate } from "@/lib/types";

/** YYYY-MM-DD of every night between check-in (inclusive) and check-out (exclusive). */
export function nightDates(checkIn: string, checkOut: string): string[] {
  const start = Date.parse(`${checkIn.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${checkOut.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return Number.isNaN(start) ? [] : [checkIn.slice(0, 10)];
  }
  const out: string[] = [];
  for (let t = start; t < end; t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

export function seasonFor(
  date: string,
  seasons: SeasonRate[],
  target: Exclude<PriceTarget, "ALL">,
): SeasonRate | undefined {
  return seasons.find(
    (s) =>
      s.active &&
      (s.target === "ALL" || s.target === target) &&
      date >= s.startDate &&
      date <= s.endDate,
  );
}

export function applyPercent(base: number, percent: number) {
  return Math.round((base * (100 + percent)) / 100);
}

export interface NightPrice {
  date: string;
  price: number;
  season?: string;
}

export function quoteNights(
  basePrice: number,
  checkIn: string,
  checkOut: string,
  seasons: SeasonRate[],
  target: Exclude<PriceTarget, "ALL">,
): { nights: NightPrice[]; total: number } {
  const nights = nightDates(checkIn, checkOut).map((date) => {
    const season = seasonFor(date, seasons, target);
    return {
      date,
      price: season ? applyPercent(basePrice, season.percent) : basePrice,
      season: season?.name,
    };
  });
  return { nights, total: nights.reduce((s, n) => s + n.price, 0) };
}

export interface RoomQuote {
  roomId: string;
  guests: number;
  nights: number;
  /** season-adjusted room charge for the stay */
  roomTotal: number;
  extraGuests: number;
  extraGuestTotal: number;
  /** roomTotal + extraGuestTotal (stored on BookingRoom.price) */
  price: number;
  ratePlanTotal: number;
  seasonNames: string[];
}

export function quoteRoom(input: {
  room: Pick<Room, "id" | "price" | "baseGuests" | "extraGuestFee">;
  guests: number;
  checkIn: string;
  checkOut: string;
  seasons: SeasonRate[];
  ratePlan?: Pick<RatePlan, "pricePerNight" | "pricePerStay"> | null;
}): RoomQuote {
  const { room, guests, checkIn, checkOut, seasons, ratePlan } = input;
  const { nights, total } = quoteNights(
    room.price,
    checkIn,
    checkOut,
    seasons,
    "ROOM",
  );
  const count = nights.length;
  const extraGuests = Math.max(0, guests - room.baseGuests);
  const extraGuestTotal = extraGuests * room.extraGuestFee * count;
  const ratePlanTotal = ratePlan
    ? ratePlan.pricePerNight * count + ratePlan.pricePerStay
    : 0;
  return {
    roomId: room.id,
    guests,
    nights: count,
    roomTotal: total,
    extraGuests,
    extraGuestTotal,
    price: total + extraGuestTotal,
    ratePlanTotal,
    seasonNames: [
      ...new Set(nights.map((n) => n.season).filter(Boolean) as string[]),
    ],
  };
}

export function quotePlots(
  plots: { price: number }[],
  checkIn: string,
  checkOut: string,
  seasons: SeasonRate[],
) {
  const pricePerNight = plots.reduce((s, p) => s + p.price, 0);
  const { nights, total } = quoteNights(
    pricePerNight,
    checkIn,
    checkOut,
    seasons,
    "PLOT",
  );
  return {
    pricePerNight,
    subtotal: total,
    seasonNames: [
      ...new Set(nights.map((n) => n.season).filter(Boolean) as string[]),
    ],
  };
}
