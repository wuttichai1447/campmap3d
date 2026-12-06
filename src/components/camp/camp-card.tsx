"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, MapPin, Star } from "lucide-react";
import { AmenityChip } from "@/components/camp/amenity-chip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/lib/store";
import type { CampingSite } from "@/lib/types";
import { thb } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CampCard({
  camp,
  plotCount,
  className,
}: {
  camp: CampingSite;
  plotCount?: number;
  className?: string;
}) {
  const favorites = useAppStore((s) => s.favorites);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const liked = favorites.includes(camp.id);

  return (
    <article
      className={cn(
        "group overflow-hidden rounded-3xl border border-forest-900/8 bg-paper-50 shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-lift",
        className,
      )}
    >
      <div className="relative aspect-[16/11] overflow-hidden">
        <Image
          src={camp.images[0]}
          alt={camp.name}
          fill
          className="object-cover transition duration-700 group-hover:scale-105"
          sizes="(max-width:768px) 100vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950/55 via-transparent to-transparent" />
        <button
          type="button"
          onClick={() => toggleFavorite(camp.id)}
          className={cn(
            "absolute right-3 top-3 grid size-10 place-items-center rounded-full backdrop-blur-md transition",
            liked
              ? "bg-ember-500 text-paper-50"
              : "bg-paper-50/80 text-forest-800 hover:bg-paper-50",
          )}
          aria-label="favorites"
        >
          <Heart className={cn("size-4", liked && "fill-current")} />
        </button>
        <div className="absolute bottom-3 left-3 flex items-center gap-2">
          <Badge className="rounded-full bg-paper-50/90 text-forest-900 hover:bg-paper-50">
            <Star className="size-3 fill-ember-500 text-ember-500" />
            {camp.rating.toFixed(1)}
            <span className="text-stone-500">({camp.reviewCount})</span>
          </Badge>
        </div>
      </div>

      <div className="space-y-3.5 p-5">
        <div>
          <p className="eyebrow text-moss-600">{camp.nameEn}</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight text-forest-900">
            {camp.name}
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-stone-600">
            <MapPin className="size-3.5" />
            {camp.district}, {camp.province}
            <span className="text-stone-400">·</span>
            {camp.distanceKm} กม.
          </p>
        </div>

        <p className="line-clamp-2 text-sm leading-relaxed text-stone-600">
          {camp.tagline}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {camp.amenities.slice(0, 4).map((a) => (
            <AmenityChip key={a} amenity={a} />
          ))}
          {camp.amenities.length > 4 && (
            <span className="rounded-full bg-paper-200 px-2.5 py-1 text-[11px] text-stone-600">
              +{camp.amenities.length - 4}
            </span>
          )}
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-forest-900/8 pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-stone-500">
              เริ่มต้น
            </p>
            <p className="font-display text-2xl font-semibold text-forest-900">
              {thb(camp.priceFrom)}
              <span className="ml-1 text-sm font-sans font-normal text-stone-500">
                / คืน
              </span>
            </p>
            {(camp.roomCount ?? 0) > 0 && (
              <p className="mt-0.5 text-xs font-medium text-moss-600">
                มีห้องพัก {camp.roomCount} ห้อง
              </p>
            )}
            {typeof plotCount === "number" && plotCount > 0 && (
              <p className="mt-0.5 text-xs text-stone-500">
                {plotCount} พื้นที่กางเต็นท์
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild variant="outline" size="sm">
              <Link href={`/camp/${camp.slug}/map`}>ดูพื้นที่</Link>
            </Button>
            <Button asChild size="sm" variant="ember">
              <Link href={`/camp/${camp.slug}`}>จอง</Link>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
