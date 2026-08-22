import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageShell>
      <div className="container py-24 text-center">
        <p className="eyebrow text-moss-600">404</p>
        <h1 className="mt-3 font-display text-5xl font-semibold text-forest-900">
          หลงทางในป่าแล้ว
        </h1>
        <p className="mx-auto mt-3 max-w-md text-stone-600">
          ไม่พบหน้าที่คุณต้องการ — กลับไปค้นหาลานกางเต็นท์หรือเปิดแผนที่ 3D ได้เลย
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild variant="ember">
            <Link href="/">หน้าแรก</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/search">ค้นหาลาน</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
