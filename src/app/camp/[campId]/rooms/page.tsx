"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { BedDouble, Check, ChevronLeft, Users } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { SERVICE_FEE, addDays, nightsBetween, thb, todayISO } from "@/lib/format";
import { quoteRoom } from "@/lib/pricing";
import { useAppStore } from "@/lib/store";
import type { CampingSite, RatePlan, StayInfo } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function RoomBookingPage() {
  const { campId } = useParams<{ campId: string }>();
  const router = useRouter();
  const search = useAppStore((s) => s.search);
  const setSearch = useAppStore((s) => s.setSearch);
  const startDraft = useAppStore((s) => s.startDraft);

  const [camp, setCamp] = useState<CampingSite | null>(null);
  const [stay, setStay] = useState<StayInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [ratePlanId, setRatePlanId] = useState<string | null>(null);

  const today = todayISO();
  const checkIn = search.checkIn < today ? today : search.checkIn;
  const checkOut =
    search.checkOut <= checkIn ? addDays(checkIn, 1) : search.checkOut;
  const nights = nightsBetween(checkIn, checkOut);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const c = await api.getCamp(campId);
        const s = await api.getStayInfo(c.id, checkIn, checkOut);
        setCamp(c);
        setStay(s);
        setRatePlanId((cur) =>
          cur && s.ratePlans.some((p) => p.id === cur)
            ? cur
            : (s.ratePlans[0]?.id ?? null),
        );
        setSelected((cur) =>
          Object.fromEntries(
            Object.entries(cur).filter(([id]) =>
              s.rooms.some((r) => r.id === id && r.available),
            ),
          ),
        );
      } catch {
        setCamp(null);
      }
      setLoading(false);
    })();
  }, [campId, checkIn, checkOut]);

  const ratePlan: RatePlan | null =
    stay?.ratePlans.find((p) => p.id === ratePlanId) ?? null;

  const quotes = useMemo(() => {
    if (!stay) return [];
    return Object.entries(selected).flatMap(([id, guests]) => {
      const room = stay.rooms.find((r) => r.id === id);
      if (!room) return [];
      return [
        {
          room,
          quote: quoteRoom({
            room,
            guests,
            checkIn,
            checkOut,
            seasons: stay.seasons,
            ratePlan,
          }),
        },
      ];
    });
  }, [stay, selected, checkIn, checkOut, ratePlan]);

  const roomTotal = quotes.reduce((s, q) => s + q.quote.price, 0);
  const planTotal = quotes.reduce((s, q) => s + q.quote.ratePlanTotal, 0);
  const total = roomTotal + planTotal + (quotes.length ? SERVICE_FEE : 0);

  const toggleRoom = (id: string, baseGuests: number) =>
    setSelected((cur) => {
      if (id in cur) {
        const next = { ...cur };
        delete next[id];
        return next;
      }
      return { ...cur, [id]: baseGuests };
    });

  const proceed = () => {
    if (!camp || !quotes.length) {
      toast.error("เลือกห้องพักอย่างน้อย 1 ห้อง");
      return;
    }
    startDraft({
      kind: "ROOM",
      campId: camp.id,
      campName: camp.name,
      campImage: quotes[0].room.images[0] ?? camp.images[0],
      province: camp.province,
      checkIn,
      checkOut,
      guests: quotes.reduce((s, q) => s + q.quote.guests, 0),
      tents: 0,
      plots: [],
      rooms: quotes.map((q) => ({
        id: q.room.id,
        name: q.room.name,
        guests: q.quote.guests,
      })),
      ratePlanId,
      equipment: [],
    });
    router.push("/checkout");
  };

  if (loading && !camp) {
    return (
      <PageShell>
        <div className="container space-y-4 py-10">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      </PageShell>
    );
  }

  if (!camp || !stay) {
    return (
      <PageShell>
        <div className="container py-24 text-center">
          <h1 className="font-display text-3xl">ไม่พบที่พัก</h1>
          <Button asChild className="mt-6">
            <Link href="/search">กลับไปค้นหา</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="container py-8">
        <Link
          href={`/camp/${camp.slug}`}
          className="inline-flex items-center gap-1 text-sm text-stone-600 hover:text-forest-900"
        >
          <ChevronLeft className="size-4" />
          {camp.name}
        </Link>
        <h1 className="mt-2 font-display text-4xl font-semibold text-forest-900">
          จองห้องพัก
        </h1>

        <div className="mt-6 grid gap-3 rounded-3xl border border-forest-900/8 bg-paper-50 p-4 shadow-soft sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-stone-500">เช็คอิน</Label>
            <Input
              type="date"
              min={today}
              value={checkIn}
              onChange={(e) => {
                const v = e.target.value;
                if (!v) return;
                setSearch({
                  checkIn: v,
                  checkOut: checkOut <= v ? addDays(v, 1) : checkOut,
                });
              }}
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-stone-500">เช็คเอาท์</Label>
            <Input
              type="date"
              min={addDays(checkIn, 1)}
              value={checkOut}
              onChange={(e) => e.target.value && setSearch({ checkOut: e.target.value })}
              className="h-11 rounded-xl"
            />
          </div>
          <div className="flex items-end">
            <p className="text-sm text-stone-600">
              {nights} คืน · เช็คอิน {camp.checkIn} · เช็คเอาท์ {camp.checkOut}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {stay.rooms.length === 0 && (
              <p className="rounded-3xl border border-dashed border-forest-900/20 p-10 text-center text-stone-600">
                ยังไม่มีห้องพักเปิดขาย
              </p>
            )}
            {stay.rooms.map((room) => {
              const chosen = room.id in selected;
              const quote = quoteRoom({
                room,
                guests: selected[room.id] ?? room.baseGuests,
                checkIn,
                checkOut,
                seasons: stay.seasons,
              });
              const avg = Math.round(quote.roomTotal / Math.max(1, quote.nights));
              return (
                <article
                  key={room.id}
                  className={cn(
                    "grid overflow-hidden rounded-3xl border bg-paper-50 shadow-soft sm:grid-cols-[220px_1fr]",
                    chosen ? "border-moss-500 ring-2 ring-moss-500/30" : "border-forest-900/8",
                    !room.available && "opacity-60",
                  )}
                >
                  <div className="relative aspect-[16/10] bg-paper-200 sm:aspect-auto sm:min-h-[180px]">
                    {room.images[0] && (
                      <Image
                        src={room.images[0]}
                        alt={room.name}
                        fill
                        className="object-cover"
                        sizes="(max-width:640px) 100vw, 220px"
                      />
                    )}
                  </div>
                  <div className="flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-xl text-forest-900">{room.name}</h2>
                        <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="size-3.5" />
                            {room.bedType}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5" />
                            {room.baseGuests} คน (สูงสุด {room.maxGuests})
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl text-forest-900">{thb(avg)}</p>
                        <p className="text-xs text-stone-500">
                          / คืน{quote.seasonNames.length ? ` · ${quote.seasonNames.join(", ")}` : ""}
                        </p>
                      </div>
                    </div>
                    {room.description && (
                      <p className="text-sm leading-relaxed text-stone-700">{room.description}</p>
                    )}
                    {room.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {room.amenities.map((a) => (
                          <span
                            key={a}
                            className="rounded-full bg-paper-200 px-2.5 py-1 text-xs text-stone-700"
                          >
                            {a}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                      {chosen ? (
                        <label className="flex items-center gap-2 text-sm text-stone-700">
                          ผู้เข้าพัก
                          <select
                            value={selected[room.id]}
                            onChange={(e) =>
                              setSelected((cur) => ({
                                ...cur,
                                [room.id]: Number(e.target.value),
                              }))
                            }
                            className="h-9 rounded-xl border border-forest-900/15 bg-paper-50 px-2"
                          >
                            {Array.from({ length: room.maxGuests }, (_, i) => i + 1).map((n) => (
                              <option key={n} value={n}>
                                {n} คน
                                {n > room.baseGuests && room.extraGuestFee
                                  ? ` (+${thb(room.extraGuestFee)}/คืน)`
                                  : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <span className="text-xs text-stone-500">
                          {room.extraGuestFee > 0
                            ? `คนเพิ่ม ${thb(room.extraGuestFee)}/คน/คืน`
                            : ""}
                        </span>
                      )}
                      <Button
                        variant={chosen ? "outline" : "ember"}
                        disabled={!room.available}
                        onClick={() => toggleRoom(room.id, room.baseGuests)}
                      >
                        {!room.available ? (
                          "ไม่ว่างช่วงนี้"
                        ) : chosen ? (
                          <>
                            <Check className="size-4" />
                            เลือกแล้ว
                          </>
                        ) : (
                          "เลือกห้องนี้"
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="h-fit space-y-5 rounded-[1.75rem] border border-forest-900/10 bg-paper-50 p-6 shadow-lift lg:sticky lg:top-24">
            {stay.ratePlans.length > 0 && (
              <div>
                <p className="text-xs uppercase tracking-wider text-stone-500">แพ็กเกจ</p>
                <div className="mt-2 space-y-2">
                  {stay.ratePlans.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setRatePlanId(p.id)}
                      className={cn(
                        "w-full rounded-2xl border p-3 text-left text-sm transition",
                        ratePlanId === p.id
                          ? "border-forest-800 bg-forest-800 text-paper-50"
                          : "border-forest-900/10 hover:border-forest-800/30",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium">{p.name}</span>
                        <span className="shrink-0 text-xs">
                          {p.pricePerNight || p.pricePerStay
                            ? `+${[
                                p.pricePerNight ? `${thb(p.pricePerNight)}/คืน` : "",
                                p.pricePerStay ? `${thb(p.pricePerStay)}/ครั้ง` : "",
                              ]
                                .filter(Boolean)
                                .join(" + ")}`
                            : "รวมในราคา"}
                        </span>
                      </div>
                      {p.description && (
                        <p
                          className={cn(
                            "mt-1 text-xs",
                            ratePlanId === p.id ? "text-paper-100/80" : "text-stone-500",
                          )}
                        >
                          {p.description}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 text-sm">
              {quotes.length === 0 ? (
                <p className="text-stone-500">ยังไม่ได้เลือกห้อง</p>
              ) : (
                quotes.map(({ room, quote }) => (
                  <div key={room.id} className="flex justify-between gap-3">
                    <span className="text-stone-600">
                      {room.name} · {quote.guests} คน × {quote.nights} คืน
                    </span>
                    <span className="font-medium text-forest-900">{thb(quote.price)}</span>
                  </div>
                ))
              )}
              {planTotal > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-stone-600">{ratePlan?.name}</span>
                  <span className="font-medium text-forest-900">{thb(planTotal)}</span>
                </div>
              )}
              {quotes.length > 0 && (
                <div className="flex justify-between gap-3">
                  <span className="text-stone-600">ค่าบริการ</span>
                  <span className="font-medium text-forest-900">{thb(SERVICE_FEE)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-forest-900/10 pt-3 text-base font-semibold text-forest-900">
                <span>ยอดรวม</span>
                <span className="font-display text-2xl">{thb(total)}</span>
              </div>
            </div>

            <Button
              className="w-full"
              size="lg"
              variant="ember"
              disabled={!quotes.length}
              onClick={proceed}
            >
              ดำเนินการจอง
            </Button>
          </aside>
        </div>
      </div>
    </PageShell>
  );
}
