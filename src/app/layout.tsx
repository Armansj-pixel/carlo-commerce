import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Carlo Commerce",
  description: "Pusat kendali operasional UMKM",
  manifest: "/manifest.webmanifest",
  applicationName: "Carlo Commerce"
};
export const viewport: Viewport = {
  themeColor: "#08111f",
  width: "device-width",
  initialScale: 1
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id"><body>{children}</body></html>;
}
