import type { Metadata } from "next";
import { Kalam } from "next/font/google";
import ClientLayout from "@/components/ClientLayout";
import "./globals.css";

// Self-hosted at build time: visitors' browsers never contact Google Fonts.
const kalam = Kalam({ weight: ["300", "400"], subsets: ["latin"], display: "swap", variable: "--font-kalam" });

export const metadata: Metadata = {
  title: "Dr. Aria",
  description: "Dr. Aria — an AI companion for emotional wellbeing. Not a doctor, therapist or emergency service.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`h-full antialiased ${kalam.variable}`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-[#F7F5F0] text-[#2C332E] font-sans" suppressHydrationWarning>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
