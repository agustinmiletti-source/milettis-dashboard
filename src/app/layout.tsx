import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OpsBite - Operaciones gastronómicas en un solo lugar",
  description: "Control de costos, ingresos y márgenes para tu negocio gastronómico",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex bg-gray-50">
        <Sidebar />
        <main className="flex-1 ml-64 p-6 max-w-full overflow-x-hidden">
          {children}
        </main>
      </body>
    </html>
  );
}
