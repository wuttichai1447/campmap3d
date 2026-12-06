"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BookingKind, CampingPlot } from "@/lib/types";

export interface BookingDraft {
  /** missing on drafts saved before room booking existed */
  kind?: BookingKind;
  campId: string;
  campName: string;
  campImage: string;
  province: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  tents: number;
  plots: {
    id: string;
    name: string;
    price: number;
    view: CampingPlot["viewType"];
  }[];
  rooms?: { id: string; name: string; guests: number }[];
  ratePlanId?: string | null;
  equipment?: { id: string; qty: number }[];
  contact?: { name: string; phone: string; email: string; note?: string };
}

export interface SearchDraft {
  province: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  tents: number;
}

interface AppState {
  favorites: string[];
  toggleFavorite: (campId: string) => void;

  search: SearchDraft;
  setSearch: (patch: Partial<SearchDraft>) => void;

  draft: BookingDraft | null;
  startDraft: (d: BookingDraft) => void;
  patchDraft: (patch: Partial<BookingDraft>) => void;
  togglePlot: (plot: BookingDraft["plots"][number]) => void;
  setEquipmentQty: (id: string, qty: number) => void;
  clearDraft: () => void;
}

const today = new Date();
const iso = (d: Date) => d.toISOString().slice(0, 10);
const plus = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      favorites: ["mountain-camp"],
      toggleFavorite: (campId) =>
        set((s) => ({
          favorites: s.favorites.includes(campId)
            ? s.favorites.filter((f) => f !== campId)
            : [...s.favorites, campId],
        })),

      search: {
        province: "all",
        checkIn: iso(plus(today, 7)),
        checkOut: iso(plus(today, 9)),
        guests: 2,
        tents: 1,
      },
      setSearch: (patch) => set((s) => ({ search: { ...s.search, ...patch } })),

      draft: null,
      startDraft: (d) => set({ draft: { ...d, equipment: d.equipment ?? [] } }),
      patchDraft: (patch) =>
        set((s) => (s.draft ? { draft: { ...s.draft, ...patch } } : s)),
      togglePlot: (plot) =>
        set((s) => {
          if (!s.draft) return s;
          const exists = s.draft.plots.some((p) => p.id === plot.id);
          return {
            draft: {
              ...s.draft,
              plots: exists
                ? s.draft.plots.filter((p) => p.id !== plot.id)
                : [...s.draft.plots, plot],
            },
          };
        }),
      setEquipmentQty: (id, qty) =>
        set((s) => {
          if (!s.draft) return s;
          const next = Math.max(0, Math.round(qty));
          const rest = (s.draft.equipment ?? []).filter((row) => row.id !== id);
          return {
            draft: {
              ...s.draft,
              equipment: next > 0 ? [...rest, { id, qty: next }] : rest,
            },
          };
        }),
      clearDraft: () => set({ draft: null }),
    }),
    {
      name: "campmap3d.v2",
      partialize: (s) => ({
        favorites: s.favorites,
        search: s.search,
        draft: s.draft,
      }),
    },
  ),
);
