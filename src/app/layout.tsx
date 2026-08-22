import type { Metadata, Viewport } from "next";
import "./globals.css";
import ClientBody from "./ClientBody";
import Script from "next/script";
import { Toaster } from "@/components/ui/sonner";
import { SessionProvider } from "@/components/providers/session-provider";
import { auth } from "@/auth-session";

export const metadata: Metadata = {
  title: {
    default: "CampMap 3D — จองลานกางเต็นท์บนแผนที่ 3 มิติ",
    template: "%s · CampMap 3D",
  },
  description:
    "ค้นหาพื้นที่กางเต็นท์ทั่วไทย เลือกจุดกางเต็นท์ของคุณเองบนแผนที่ 3D แบบ Interactive แล้วจองได้ทันที",
  keywords: ["camping", "ลานกางเต็นท์", "จองที่กางเต็นท์", "3D map", "แคมป์ปิ้ง"],
};

export const viewport: Viewport = {
  themeColor: "#0C1B13",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Anuphan:wght@300;400;500;600;700&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;0,9..144,700;0,9..144,900;1,9..144,400;1,9..144,600&family=Noto+Serif+Thai:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
        {process.env.NODE_ENV === "development" && (
          <>
            <Script
              crossOrigin="anonymous"
              src="//unpkg.com/react-grab/dist/index.global.js"
            />
            <Script
              crossOrigin="anonymous"
              src="//unpkg.com/same-runtime/dist/index.global.js"
            />
          </>
        )}
      </head>
      <body suppressHydrationWarning className="antialiased">
        <SessionProvider session={session}>
          <ClientBody>{children}</ClientBody>
          <Toaster />
        </SessionProvider>
      </body>
    </html>
  );
}
