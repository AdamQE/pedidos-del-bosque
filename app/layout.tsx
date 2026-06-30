import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Del Bosque - Pedidos",
  description: "Pedidos por campaña de Del Bosque - Tienda Boliviana",
  icons: {
    icon: "/logoDelBosque.jpg"
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
