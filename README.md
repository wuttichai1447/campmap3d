# CampMap 3D

แพลตฟอร์มจองลานกางเต็นท์แบบ Interactive 3D Map — ค้นหาลาน เลือกจุดกางเต็นท์บนแผนที่ 3D แล้วจองจนถึงชำระเงิน

## Stack

- Next.js 15 · TypeScript · Tailwind · shadcn/ui
- Three.js (CampScene engine)
- MapLibre GL JS (2D / Satellite)
- Zustand · Framer Motion · Recharts
- Prisma + **PostgreSQL** (Neon แนะนำคู่กับ Vercel)
- Auth.js credentials + bcrypt
- ล็อกแปลง / สต็อกอุปกรณ์ตามช่วงวันที่

## เริ่มใช้งาน (local)

1. สร้าง Postgres ฟรีที่ [Neon](https://neon.tech) แล้วคัดลอก connection string
2. ตั้งค่า env:

```bash
cp .env.example .env
```

แก้ใน `.env`:

- `DATABASE_URL` → Neon connection string (`?sslmode=require`)
- `AUTH_SECRET` → สุ่มยาวๆ เช่น `openssl rand -base64 32`
- `AUTH_URL` → `http://localhost:3000`

```bash
npm install
npm run db:setup
npm run dev
```

`db:setup` = migrate + seed ลาน / แปลง / อุปกรณ์ / บัญชีเดโม

เปิด [http://localhost:3000](http://localhost:3000)

### Demo accounts

| Role | Email | Password |
|------|-------|----------|
| User | `demo@campmap.app` | `camp1234` |
| Admin | `admin@campmap.app` | `admin1234` |

## Deploy บน Vercel

ดูขั้นตอนเทคนิคด้านล่าง  
**คู่มือการใช้งาน:** [ฉบับเต็ม](./docs/manual/README.md) · [เฉพาะระบบหลังบ้าน](./docs/manual/admin-guide.md)

### 1) ฐานข้อมูล
- สร้างโปรเจกต์ Neon → คัดลอก **pooled** connection string

### 2) Push โค้ดขึ้น GitHub แล้ว Import ที่ Vercel

### 3) Environment Variables บน Vercel

| Name | Value |
|------|--------|
| `DATABASE_URL` | Neon Postgres URL |
| `AUTH_SECRET` | สุ่มยาว (คนละค่ากับ local) |
| `AUTH_URL` | `https://your-app.vercel.app` (หรือโดเมนจริง) |

หลังได้โดเมนถาวร อัปเดต `AUTH_URL` ให้ตรง

### 4) Build
สคริปต์ `npm run build` จะรัน:

1. `prisma generate`
2. `prisma migrate deploy`
3. `next build`

ไม่ต้องตั้ง Build Command พิเศษ

### 5) Seed ข้อมูลครั้งแรก (ครั้งเดียว)
หลัง deploy สำเร็จ รันจากเครื่อง (ชี้ `DATABASE_URL` ไป DB โปรดักชัน):

```bash
npm run db:seed
```

**อย่าเปิดบัญชีเดโมบนโปรดักชันนานๆ** — เปลี่ยนรหัสหรือลบหลังโชว์เสร็จ

### ข้อจำกัดตอนนี้
- ชำระเงินยังเป็น **mock** (กดจ่ายแล้วคอนเฟิร์มทันที)
- เหมาะกับเดโม / pilot — ยังไม่ใช่รับเงินจริง

## User flow

1. หน้าแรก → ค้นหาลาน
2. `/search` → เลือกลาน
3. `/camp/[id]/map` → เลือกแปลงบนแผนที่ 3D
4. `/checkout` → ยืนยันการจอง
5. `/checkout/payment` → Mock QR / Transfer / Card
6. `/booking/[id]` → Booking ID + QR Check-in
7. `/dashboard/bookings` → จัดการการจอง

## Admin

- `/admin` — Dashboard + charts
- `/admin/camps` — เพิ่ม/แก้ไข/ลบลาน
- `/admin/editor/[campId]` — 3D Map Editor (Add Plot / Tree / Move / Delete)

## API

- `GET /api/camps`
- `GET /api/camps/:id`
- `GET /api/camps/:id/plots`
- `GET /api/camps/:id/map`
- `GET /api/availability`
- `GET|POST /api/bookings`
- `POST /api/payments`
- `POST /api/admin/camps`
- `POST|PUT|DELETE /api/admin/plots`
