export const SERVICE_FEE = 100;

export function thb(n: number, withSymbol = true) {
  const v = new Intl.NumberFormat("th-TH", { maximumFractionDigits: 0 }).format(
    Math.round(n),
  );
  return withSymbol ? `฿${v}` : v;
}

export function baht(n: number) {
  return `${new Intl.NumberFormat("th-TH").format(Math.round(n))} บาท`;
}

const TH_MONTH = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

export function formatDate(input: string | Date) {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getDate()} ${TH_MONTH[d.getMonth()]} ${d.getFullYear() + 543}`;
}

export function formatDateShort(input: string | Date) {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getDate()} ${TH_MONTH[d.getMonth()]}`;
}

export function formatDateTime(input: string | Date) {
  const d = typeof input === "string" ? new Date(input) : input;
  return `${formatDate(d)} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")} น.`;
}

export function nightsBetween(checkIn: string, checkOut: string) {
  const a = new Date(checkIn).getTime();
  const b = new Date(checkOut).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 1;
  return Math.max(1, Math.round((b - a) / 86_400_000));
}

export function addDays(date: string, n: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Today's date in the viewer's local timezone, as YYYY-MM-DD. */
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

export const VIEW_LABEL: Record<string, string> = {
  MOUNTAIN: "วิวภูเขา",
  RIVER: "วิวริมน้ำ",
  FOREST: "วิวป่า",
  LAKE: "วิวทะเลสาบ",
  SUNRISE: "วิวพระอาทิตย์ขึ้น",
  VALLEY: "วิวหุบเขา",
};

export const TERRAIN_LABEL: Record<string, string> = {
  GRASS: "พื้นหญ้า",
  GRAVEL: "พื้นกรวด",
  SAND: "พื้นทราย",
  WOOD_DECK: "เด็คไม้",
  SLOPE: "พื้นลาดเอียง",
};

export const STATUS_LABEL: Record<string, string> = {
  AVAILABLE: "ว่าง",
  SELECTED: "กำลังเลือก",
  BOOKED: "ถูกจองแล้ว",
  MAINTENANCE: "ปิดปรับปรุง",
};

export const STATUS_COLOR: Record<string, string> = {
  AVAILABLE: "#7EA34C",
  SELECTED: "#E7B324",
  BOOKED: "#C0503A",
  MAINTENANCE: "#8C8271",
};

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอชำระเงิน",
  VERIFYING: "รอตรวจสลิป",
  CONFIRMED: "ยืนยันแล้ว",
  CANCELLED: "ยกเลิกแล้ว",
  COMPLETED: "เสร็จสิ้น",
};

export const BOOKING_STATUS_CLASS: Record<string, string> = {
  PENDING: "bg-ember-500/15 text-ember-600",
  VERIFYING: "bg-sky-500/15 text-sky-700",
  CONFIRMED: "bg-moss-500/15 text-forest-800",
  CANCELLED: "bg-status-booked/15 text-status-booked",
  COMPLETED: "bg-stone-500/15 text-stone-600",
};

export const BOOKING_KIND_LABEL: Record<string, string> = {
  CAMPING: "ลานกางเต็นท์",
  ROOM: "ห้องพัก",
};

export const BOOKING_SOURCE_LABEL: Record<string, string> = {
  ONLINE: "จองออนไลน์",
  WALK_IN: "Walk-in",
  PHONE: "โทรศัพท์",
  LINE: "LINE",
  FACEBOOK: "Facebook",
  OTHER: "อื่นๆ",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  QR: "PromptPay QR",
  TRANSFER: "โอนเงิน",
  CARD: "บัตร (ทดลอง)",
  CASH: "เงินสด",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอตรวจสอบ",
  PAID: "ชำระแล้ว",
  FAILED: "ไม่ผ่าน",
  REFUNDED: "คืนเงินแล้ว",
};

export const ROOM_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "เปิดขาย",
  MAINTENANCE: "ปิดซ่อม",
  HIDDEN: "ซ่อน",
};

/** "ห้อง 1, ห้อง 2" or "A01, A02" depending on what was booked. */
export function bookingUnits(b: {
  kind?: string;
  plotNames: string[];
  rooms?: { name: string }[];
}) {
  if (b.kind === "ROOM") return (b.rooms ?? []).map((r) => r.name).join(", ");
  return b.plotNames.join(", ");
}

export function bookingUnitsLabel(b: { kind?: string }) {
  return b.kind === "ROOM" ? "ห้องพัก" : "พื้นที่";
}

/** True when the public demo "pay instantly" button is allowed. */
export const DEMO_PAYMENT = process.env.NEXT_PUBLIC_DEMO_PAYMENT === "true";
