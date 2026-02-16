import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "TCM Technical Content Manager",
    template: "%s | TCM Technical Content Manager",
  },
  description: "Your centralized platform for Web Development, Data Structures & Algorithms, and Q&A content.",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://fetch-ui.vercel.app", // Placeholder URL
    title: "TCM Technical Content Manager",
    description: "Master Web Dev, DSA, and more with our curated technical content.",
    siteName: "TCM Technical Content Manager",
  },
  twitter: {
    card: "summary_large_image",
    title: "TCM Technical Content Manager",
    description: "Master Web Dev, DSA, and more with our curated technical content.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
