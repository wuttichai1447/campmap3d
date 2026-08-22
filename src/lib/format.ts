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

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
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
  CONFIRMED: "ยืนยันแล้ว",
  CANCELLED: "ยกเลิกแล้ว",
  COMPLETED: "เสร็จสิ้น",
};
