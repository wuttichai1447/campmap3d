import {
  Binoculars,
  CircleParking,
  Droplets,
  Flame,
  Mountain,
  PawPrint,
  ShowerHead,
  Store,
  TentTree,
  Toilet,
  UtensilsCrossed,
  Waves,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { AmenityKey } from "@/lib/types";
import { AMENITY_MAP } from "@/lib/data/amenities";
import { cn } from "@/lib/utils";

export const AMENITY_ICONS: Record<AmenityKey, LucideIcon> = {
  toilet: Toilet,
  shower: ShowerHead,
  electricity: Zap,
  wifi: Wifi,
  restaurant: UtensilsCrossed,
  viewpoint: Binoculars,
  river: Waves,
  mountain: Mountain,
  petFriendly: PawPrint,
  parking: CircleParking,
  firepit: Flame,
  store: Store,
  dishwash: Droplets,
  shelter: TentTree,
};

export function AmenityChip({
  amenity,
  className,
}: {
  amenity: AmenityKey;
  className?: string;
}) {
  const Icon = AMENITY_ICONS[amenity];
  const meta = AMENITY_MAP[amenity];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-forest-800/[.06] px-2.5 py-1 text-[11px] font-medium text-forest-800",
        className,
      )}
    >
      <Icon className="size-3.5 opacity-70" />
      {meta?.label ?? amenity}
    </span>
  );
}

export function AmenityIcon({
  amenity,
  className,
}: {
  amenity: AmenityKey;
  className?: string;
}) {
  const Icon = AMENITY_ICONS[amenity];
  return <Icon className={className} />;
}
