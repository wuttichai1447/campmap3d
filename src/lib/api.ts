import type {
  Booking,
  BookingStatus,
  CampingPlot,
  CampingSite,
  EquipmentAvailability,
  MapObject,
  Payment,
  PaymentMethod,
  PlotAvailability,
  Review,
  SearchFilters,
} from "@/lib/types";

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

  createBooking: (body: {
    campingSiteId: string;
    plotIds: string[];
    checkIn: string;
    checkOut: string;
    guests: number;
    tents: number;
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

  createPayment: (bookingId: string, method: PaymentMethod, amount: number) =>
    request<Payment>("/api/payments", {
      method: "POST",
      body: JSON.stringify({ bookingId, method, amount }),
    }),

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
