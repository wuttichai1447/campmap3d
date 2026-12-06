import type {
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
  RatePlan,
  Review,
  Room,
  SearchFilters,
  SeasonRate,
  StayInfo,
} from "@/lib/types";

export interface CalendarData {
  camp: { id: string; name: string; slug: string };
  rooms: Room[];
  plots: { id: string; name: string; zone: string; status: string }[];
  bookings: {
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
  }[];
  blocks: DateBlock[];
}

export interface AdminOverview {
  today: string;
  arrivals: Booking[];
  departures: Booking[];
  verifying: Booking[];
  inHouse: number;
  rooms: { total: number; occupied: number };
  plots: { total: number; occupied: number };
  revenueToday: number;
  revenueMonth: number;
  days: { date: string; revenue: number; bookings: number }[];
}

export interface MonthlyReport {
  month: string;
  daysInMonth: number;
  revenue: number;
  bookings: number;
  cancelled: number;
  guests: number;
  roomOccupancy: number;
  plotOccupancy: number;
  rooms: { id: string; name: string; nights: number; occupancy: number }[];
  bySource: { key: string; count: number; total: number }[];
  byKind: { key: string; count: number; total: number }[];
  byRatePlan: { key: string; count: number; total: number }[];
  byMethod: { key: string; total: number }[];
  daily: { date: string; revenue: number; rooms: number }[];
}

export interface ManualBookingInput {
  campingSiteId: string;
  kind: BookingKind;
  plotIds?: string[];
  rooms?: { id: string; guests: number }[];
  ratePlanId?: string | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  tents?: number;
  contact: { name: string; phone: string; email?: string; note?: string };
  source: BookingSource;
  status?: "PENDING" | "CONFIRMED";
  paidWith?: PaymentMethod | null;
  adminNote?: string;
}

export type AdminBookingAction =
  | { action: "confirm" }
  | { action: "cancel" }
  | { action: "checkin" }
  | { action: "checkout" }
  | { action: "mark-paid"; method: PaymentMethod }
  | { action: "note"; adminNote: string };

function qs(params: Record<string, string | number | undefined | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: string;
    ok?: boolean;
  };
  if (!res.ok) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return (json.data ?? json) as T;
}

function campQuery(filters: SearchFilters = {}) {
  const p = new URLSearchParams();
  if (filters.q) p.set("q", filters.q);
  if (filters.province) p.set("province", filters.province);
  if (filters.district) p.set("district", filters.district);
  if (filters.minPrice != null) p.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice != null) p.set("maxPrice", String(filters.maxPrice));
  if (filters.maxDistance != null)
    p.set("maxDistance", String(filters.maxDistance));
  if (filters.amenities?.length) p.set("amenities", filters.amenities.join(","));
  if (filters.sort) p.set("sort", filters.sort);
  const q = p.toString();
  return q ? `/api/camps?${q}` : "/api/camps";
}

export const api = {
  listCamps: (filters: SearchFilters = {}) =>
    request<CampingSite[]>(campQuery(filters)),

  getCamp: (id: string) => request<CampingSite>(`/api/camps/${id}`),

  getPlots: (campId: string) =>
    request<CampingPlot[]>(`/api/camps/${campId}/plots`),

  getCampMap: (campId: string) =>
    request<{ camp: CampingSite; plots: CampingPlot[]; objects: MapObject[] }>(
      `/api/camps/${campId}/map`,
    ),

  getReviews: (campId: string) =>
    request<Review[]>(`/api/camps/${campId}/reviews`),

  getAvailability: (campId: string, checkIn: string, checkOut: string) =>
    request<PlotAvailability[]>(
      `/api/availability?campId=${encodeURIComponent(campId)}&checkIn=${checkIn}&checkOut=${checkOut}`,
    ),

  getEquipmentAvailability: (
    campId: string,
    checkIn: string,
    checkOut: string,
  ) =>
    request<EquipmentAvailability[]>(
      `/api/camps/${campId}/equipment?checkIn=${checkIn}&checkOut=${checkOut}`,
    ),

  listBookings: () => request<Booking[]>("/api/bookings"),

  getBooking: (id: string) => request<Booking>(`/api/bookings/${id}`),

  getStayInfo: (campId: string, checkIn?: string, checkOut?: string) =>
    request<StayInfo>(`/api/camps/${campId}/stay${qs({ checkIn, checkOut })}`),

  createBooking: (body: {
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
    contact: { name: string; phone: string; email: string; note?: string };
  }) =>
    request<Booking>("/api/bookings", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateBookingStatus: (id: string, status: BookingStatus) =>
    request<Booking>(`/api/bookings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  createPayment: (bookingId: string, method: PaymentMethod, slipImage?: string) =>
    request<Payment>("/api/payments", {
      method: "POST",
      body: JSON.stringify({ bookingId, method, slipImage }),
    }),

  admin: {
    overview: (campId?: string) =>
      request<AdminOverview>(`/api/admin/overview${qs({ campId })}`),

    listBookings: (filters: {
      campId?: string;
      status?: BookingStatus | "";
      kind?: BookingKind | "";
      q?: string;
      from?: string;
      to?: string;
    } = {}) => request<Booking[]>(`/api/admin/bookings${qs(filters)}`),

    createBooking: (body: ManualBookingInput) =>
      request<Booking>("/api/admin/bookings", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    updateBooking: (id: string, body: AdminBookingAction) =>
      request<Booking>(`/api/admin/bookings/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),

    getSlip: (bookingId: string) =>
      request<{ slipImage: string }>(`/api/admin/payments/${bookingId}`),

    verifyPayment: (bookingId: string, approve: boolean, note?: string) =>
      request<Booking>(`/api/admin/payments/${bookingId}`, {
        method: "POST",
        body: JSON.stringify({ approve, note }),
      }),

    calendar: (campId: string, from: string, days: number) =>
      request<CalendarData>(`/api/admin/calendar${qs({ campId, from, days })}`),

    report: (month: string, campId?: string) =>
      request<MonthlyReport>(`/api/admin/reports${qs({ month, campId })}`),

    listRooms: (campId: string) =>
      request<Room[]>(`/api/admin/rooms${qs({ campId })}`),
    saveRoom: (room: Partial<Room> & { campingSiteId: string; name: string; price: number }) =>
      request<Room>("/api/admin/rooms", {
        method: "POST",
        body: JSON.stringify(room),
      }),
    deleteRoom: (id: string) =>
      request<{ ok: boolean; hidden: boolean }>(`/api/admin/rooms${qs({ id })}`, {
        method: "DELETE",
      }),

    listRatePlans: (campId: string) =>
      request<RatePlan[]>(`/api/admin/rate-plans${qs({ campId })}`),
    saveRatePlan: (plan: Partial<RatePlan> & { campingSiteId: string; name: string }) =>
      request<RatePlan>("/api/admin/rate-plans", {
        method: "POST",
        body: JSON.stringify(plan),
      }),
    deleteRatePlan: (id: string) =>
      request<{ ok: boolean }>(`/api/admin/rate-plans${qs({ id })}`, {
        method: "DELETE",
      }),

    listSeasons: (campId: string) =>
      request<SeasonRate[]>(`/api/admin/seasons${qs({ campId })}`),
    saveSeason: (season: Partial<SeasonRate> & { campingSiteId: string; name: string }) =>
      request<SeasonRate>("/api/admin/seasons", {
        method: "POST",
        body: JSON.stringify(season),
      }),
    deleteSeason: (id: string) =>
      request<{ ok: boolean }>(`/api/admin/seasons${qs({ id })}`, {
        method: "DELETE",
      }),

    listBlocks: (campId: string, from?: string, to?: string) =>
      request<DateBlock[]>(`/api/admin/blocks${qs({ campId, from, to })}`),
    createBlock: (block: Omit<DateBlock, "id">) =>
      request<DateBlock>("/api/admin/blocks", {
        method: "POST",
        body: JSON.stringify(block),
      }),
    deleteBlock: (id: string) =>
      request<{ ok: boolean }>(`/api/admin/blocks${qs({ id })}`, {
        method: "DELETE",
      }),
  },

  upsertCamp: (camp: CampingSite) =>
    request<CampingSite>("/api/admin/camps", {
      method: "POST",
      body: JSON.stringify(camp),
    }),

  deleteCamp: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/camps/${id}`, { method: "DELETE" }),

  upsertPlot: (plot: CampingPlot) =>
    request<CampingPlot>("/api/admin/plots", {
      method: "POST",
      body: JSON.stringify(plot),
    }),

  deletePlot: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/plots/${id}`, { method: "DELETE" }),

  upsertMapObject: (o: MapObject) =>
    request<MapObject>("/api/admin/objects", {
      method: "POST",
      body: JSON.stringify(o),
    }),

  updateProfile: (patch: { name?: string; phone?: string; email?: string }) =>
    request<{ id: string; name: string; email: string; phone?: string }>(
      "/api/me",
      { method: "PATCH", body: JSON.stringify(patch) },
    ),

  register: (body: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) =>
    request<{ id: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
