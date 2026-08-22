import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={cn("h-9 w-9", className)}
      aria-hidden="true"
    >
      <title>CampMap 3D</title>
      <rect width="40" height="40" rx="12" className="fill-forest-800" />
      {/* contour rings */}
      <path
        d="M6 27c4-5 9-7 14-7s10 2 14 7"
        stroke="currentColor"
        className="text-moss-500/45"
        strokeWidth="1.1"
        fill="none"
      />
      <path
        d="M9 31c3.5-4 7-5.5 11-5.5S27.5 27 31 31"
        stroke="currentColor"
        className="text-moss-500/30"
        strokeWidth="1.1"
        fill="none"
      />
      {/* tent */}
      <path d="M20 9.5 30 26H10L20 9.5Z" className="fill-paper-100" />
      <path d="M20 9.5 30 26h-6.4L20 9.5Z" className="fill-moss-400" />
      <path d="M20 17.2 24.6 26h-9.2L20 17.2Z" className="fill-forest-800" />
      <circle cx="20" cy="30.6" r="1.7" className="fill-ember-500" />
    </svg>
  );
}

export function Logo({
  className,
  tone = "dark",
  href = "/",
}: {
  className?: string;
  tone?: "dark" | "light";
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
    >
      <LogoMark className="transition-transform duration-300 group-hover:-rotate-6" />
      <span className="leading-none">
        <span
          className={cn(
            "block font-display text-[19px] font-semibold tracking-tight",
            tone === "light" ? "text-paper-50" : "text-forest-900",
          )}
        >
          CampMap
          <span className="text-ember-500"> 3D</span>
        </span>
        <span
          className={cn(
            "mt-0.5 block text-[9px] uppercase tracking-[0.32em]",
            tone === "light" ? "text-paper-100/55" : "text-stone-500",
          )}
        >
          Pitch your spot
        </span>
      </span>
    </Link>
  );
}
