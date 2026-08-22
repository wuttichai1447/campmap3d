import Link from "next/link";
import { Logo } from "@/components/brand/logo";

const COLS = [
  {
    title: "สำรวจ",
    links: [
      { href: "/search", label: "ค้นหาลานกางเต็นท์" },
      { href: "/map", label: "แผนที่ภาพรวม" },
      { href: "/camp/mountain-camp/map", label: "ลองแผนที่ 3D" },
    ],
  },
  {
    title: "บัญชี",
    links: [
      { href: "/login", label: "เข้าสู่ระบบ" },
      { href: "/register", label: "สมัครสมาชิก" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/dashboard/bookings", label: "การจองของฉัน" },
    ],
  },
  {
    title: "ผู้ประกอบการ",
    links: [
      { href: "/admin", label: "Admin Console" },
      { href: "/admin/camps", label: "จัดการลาน" },
      { href: "/admin/editor/mountain-camp", label: "3D Map Editor" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-forest-900/10 bg-forest-950 text-paper-100">
      <div className="pointer-events-none absolute inset-0 topo opacity-40" />
      <div className="container relative grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo tone="light" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper-100/65">
            แพลตฟอร์มจองลานกางเต็นท์ที่ให้คุณเลือกจุดกางเต็นท์บนแผนที่ 3D
            แบบ Interactive — มองเห็นพื้นที่จริงก่อนจองทุกครั้ง
          </p>
        </div>
        {COLS.map((col) => (
          <div key={col.title}>
            <p className="eyebrow text-moss-400">{col.title}</p>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-sm text-paper-100/70 transition hover:text-paper-50"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container relative flex flex-col gap-2 border-t border-white/10 py-5 text-xs text-paper-100/45 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} CampMap 3D. Pitch your spot.</span>
        <span>Demo credentials · demo@campmap.app / camp1234</span>
      </div>
    </footer>
  );
}
