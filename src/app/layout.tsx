
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Nexlite | Wires & Cables",
    template: "%s | Nexlite | Wires & Cables",
  },
  description:
    "Explore electrical wires, power cables, flexible cables and industrial cable solutions.",
  applicationName: "Nexlite Wires & Cables",
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
