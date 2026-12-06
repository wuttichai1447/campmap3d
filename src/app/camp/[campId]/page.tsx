"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  BedDouble,
  Heart,
  MapPin,
  Mountain,
  Star,
  Tent,
  Users,
} from "lucide-react";
import { AmenityChip } from "@/components/camp/amenity-chip";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { thb, formatDate } from "@/lib/format";
import { useAppStore } from "@/lib/store";
import type { CampingPlot, CampingSite, Review, StayInfo } from "@/lib/types";

export default function CampDetailPage() {
  const { campId } = useParams<{ campId: string }>();
  const router = useRouter();
  const search = useAppStore((s) => s.search);
  const startDraft = useAppStore((s) => s.startDraft);
  const favorites = useAppStore((s) => s.favorites);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);

  const [camp, setCamp] = useState<CampingSite | null>(null);
  const [plots, setPlots] = useState<CampingPlot[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stay, setStay] = useState<StayInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const c = await api.getCamp(campId);
        const [p, r, s] = await Promise.all([
          api.getPlots(c.id),
          api.getReviews(c.id),
          api.getStayInfo(c.id, search.checkIn, search.checkOut).catch(() => null),
        ]);
        setCamp(c);
        setPlots(p);
        setReviews(r);
        setStay(s);
      } catch {
        setCamp(null);
      }
      setLoading(false);
    })();
  }, [campId]);

  if (loading) {
    return (
      <PageShell>
        <div className="container space-y-6 py-10">
          <Skeleton className="h-[360px] rounded-[2rem]" />
          <Skeleton className="h-40 rounded-3xl" />
        </div>
      </PageShell>
    );
  }

  if (!camp) {
    return (
      <PageShell>
        <div className="container py-24 text-center">
          <h1 className="font-display text-3xl">ไม่พบลานกางเต็นท์</h1>
          <Button asChild className="mt-6">
            <Link href="/search">กลับไปค้นหา</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const available = plots.filter((p) => p.status === "AVAILABLE").length;
  const liked = favorites.includes(camp.id);
  const rooms = stay?.rooms ?? [];
  const hasRooms = rooms.length > 0;
  const hasPlots = plots.length > 0;
  const roomFrom = hasRooms ? Math.min(...rooms.map((r) => r.price)) : 0;
  const priceFrom =
    hasRooms && !hasPlots ? roomFrom : camp.priceFrom;

  const beginBooking = () => {
    startDraft({
      kind: "CAMPING",
      campId: camp.id,
      campName: camp.name,
      campImage: camp.images[0],
      province: camp.province,
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      guests: search.guests,
      tents: search.tents,
      plots: [],
    });
    router.push(`/camp/${camp.slug}/map`);
  };

  return (
    <PageShell>
      <div className="container py-8">
        <div className="grid gap-3 md:grid-cols-4 md:grid-rows-2">
          <div className="relative aspect-[16/11] overflow-hidden rounded-[1.75rem] md:col-span-2 md:row-span-2 md:aspect-auto md:min-h-[420px]">
            <Image
              src={camp.images[0]}
              alt={camp.name}
              fill
              className="object-cover"
              priority
              sizes="(max-width:768px) 100vw, 50vw"
            />
          </div>
          {camp.images.slice(1, 5).map((src, i) => (
            <div
              key={src}
              className="relative hidden aspect-[4/3] overflow-hidden rounded-3xl md:block"
            >
              <Image
                src={src}
                alt={`${camp.name} ${i + 2}`}
                fill
                className="object-cover"
                sizes="25vw"
              />
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_340px]">
          <div>
            <p className="eyebrow text-moss-600">{camp.nameEn}</p>
            <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
              <h1 className="font-display text-4xl font-semibold tracking-tight text-forest-900">
                {camp.name}
              </h1>
              <button
                type="button"
                onClick={() => toggleFavorite(camp.id)}
                className={`grid size-11 place-items-center rounded-full border ${
                  liked
                    ? "border-ember-500 bg-ember-500 text-paper-50"
                    : "border-forest-900/15 text-forest-800"
                }`}
              >
                <Heart className={`size-4 ${liked ? "fill-current" : ""}`} />
              </button>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" />
                {camp.address}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Star className="size-4 fill-ember-500 text-ember-500" />
                {camp.rating} ({camp.reviewCount} รีวิว)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mountain className="size-4" />
                {camp.elevation} ม.
              </span>
            </p>

            <p className="mt-6 max-w-3xl text-base leading-relaxed text-stone-700">
              {camp.description}
            </p>

            {hasRooms && (
              <>
                <div className="mt-10 flex flex-wrap items-end justify-between gap-3">
                  <h2 className="font-display text-2xl font-semibold text-forest-900">
                    ห้องพัก
                  </h2>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/camp/${camp.slug}/rooms`}>ดูห้องว่างทั้งหมด</Link>
                  </Button>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {rooms.slice(0, 4).map((room) => (
                    <Link
                      key={room.id}
                      href={`/camp/${camp.slug}/rooms`}
                      className="group overflow-hidden rounded-3xl border border-forest-900/8 bg-paper-50 shadow-soft transition hover:shadow-lift"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-paper-200">
                        {room.images[0] && (
                          <Image
                            src={room.images[0]}
                            alt={room.name}
                            fill
                            className="object-cover transition group-hover:scale-[1.03]"
                            sizes="(max-width:640px) 100vw, 33vw"
                          />
                        )}
                        <span
                          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-medium ${
                            room.available
                              ? "bg-moss-500 text-paper-50"
                              : "bg-stone-700/80 text-paper-50"
                          }`}
                        >
                          {room.available ? "ว่าง" : "เต็ม"}
                        </span>
                      </div>
                      <div className="p-4">
                        <p className="font-display text-lg text-forest-900">
                          {room.name}
                        </p>
                        <p className="mt-1 flex items-center gap-3 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1">
                            <BedDouble className="size-3.5" />
                            {room.bedType}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="size-3.5" />
                            สูงสุด {room.maxGuests} คน
                          </span>
                        </p>
                        <p className="mt-2 font-medium text-forest-900">
                          {thb(room.price)}
                          <span className="text-xs font-normal text-stone-500">
                            {" "}
                            / คืน
                          </span>
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}

            <h2 className="mt-10 font-display text-2xl font-semibold text-forest-900">
              สิ่งอำนวยความสะดวก
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {camp.amenities.map((a) => (
                <AmenityChip key={a} amenity={a} />
              ))}
            </div>

            <h2 className="mt-10 font-display text-2xl font-semibold text-forest-900">
              กฎของลาน
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-stone-700">
              {camp.rules.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-moss-500" />
                  {r}
                </li>
              ))}
            </ul>

            <h2 className="mt-10 font-display text-2xl font-semibold text-forest-900">
              รีวิวจากผู้เข้าพัก
            </h2>
            <div className="mt-4 grid gap-4">
              {reviews.map((rv) => (
                <div
                  key={rv.id}
                  className="rounded-2xl border border-forest-900/8 bg-paper-50 p-5"
                >
                  <div className="flex items-center gap-3">
                    <Image
                      src={rv.avatar}
                      alt={rv.author}
                      width={40}
                      height={40}
                      className="rounded-full bg-paper-200"
                    />
                    <div>
                      <p className="font-medium text-forest-900">{rv.author}</p>
                      <p className="text-xs text-stone-500">
                        {formatDate(rv.date)} · {"★".repeat(rv.rating)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-stone-700">
                    {rv.comment}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <aside className="h-fit rounded-[1.75rem] border border-forest-900/10 bg-paper-50 p-6 shadow-lift lg:sticky lg:top-24">
            <p className="text-sm text-stone-500">เริ่มต้น</p>
            <p className="font-display text-3xl font-semibold text-forest-900">
              {thb(priceFrom)}
              <span className="ml-1 text-base font-sans font-normal text-stone-500">
                / คืน
              </span>
            </p>
            <div className="mt-5 space-y-2 rounded-2xl bg-paper-200/70 p-4 text-sm">
              {hasRooms && (
                <Row
                  label="ห้องพัก"
                  value={`${rooms.filter((r) => r.available).length}/${rooms.length} ห้องว่าง`}
                />
              )}
              {hasPlots && (
                <>
                  <Row label="พื้นที่กางเต็นท์" value={`${plots.length} แปลง`} />
                  <Row label="ว่างตอนนี้" value={`${available} แปลง`} />
                </>
              )}
              <Row label="เช็คอิน" value={camp.checkIn} />
              <Row label="เช็คเอาท์" value={camp.checkOut} />
            </div>
            {hasRooms && (
              <Button asChild className="mt-5 w-full" size="lg" variant="ember">
                <Link href={`/camp/${camp.slug}/rooms`}>
                  <BedDouble className="size-4" />
                  จองห้องพัก
                </Link>
              </Button>
            )}
            {hasPlots && (
              <>
                <Button
                  className="mt-3 w-full"
                  size="lg"
                  variant={hasRooms ? "outline" : "ember"}
                  onClick={beginBooking}
                >
                  <Tent className="size-4" />
                  เลือกจุดกางเต็นท์บนแผนที่ 3D
                </Button>
                <p className="mt-2 text-center text-xs text-stone-500">
                  ลืมของได้ — เช่าเต็นท์ ถุงนอน เตา และอุปกรณ์ตั้งแคมป์ตอนจอง
                </p>
                {!hasRooms && (
                  <Button asChild variant="outline" className="mt-2 w-full" size="lg">
                    <Link href={`/camp/${camp.slug}/map`}>เปิดแผนที่อย่างเดียว</Link>
                  </Button>
                )}
              </>
            )}
          </aside>
        </div>
      </div>
    </PageShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-stone-600">{label}</span>
      <span className="font-medium text-forest-900">{value}</span>
    </div>
  );
}
