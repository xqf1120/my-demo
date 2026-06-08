import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Clawd · AI 日记",
  description: "你最温暖的小螃蟹。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh" className="h-full antialiased">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
