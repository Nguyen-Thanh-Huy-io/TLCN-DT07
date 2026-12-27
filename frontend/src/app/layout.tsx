import type { Metadata } from "next";
import { Be_Vietnam_Pro, Merriweather, Noto_Serif, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ClientLayout } from "@/components/layout/ClientLayout";
import { SOCIAL_LINKS } from "@/constants/routes";

const beVietnamPro = Be_Vietnam_Pro({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "vietnamese"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

const merriweather = Merriweather({
  subsets: ["latin", "vietnamese"],
  variable: "--font-merriweather",
  display: "swap",
});

const notoSerif = Noto_Serif({
  subsets: ["latin", "vietnamese"],
  variable: "--font-noto-serif",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
  display: "swap",
});

const SITE_TITLE = "HISGO — Nền tảng Học tập & Khám phá Lịch sử Tương tác";
const SITE_DESCRIPTION =
  "Khám phá Lịch sử Việt Nam, Thế giới & Địa phương 34 tỉnh/thành qua Dòng thời gian, Bản đồ Lịch sử tương tác, Lộ trình học, Luyện đề và Trợ lý AI bám nguồn.";
const OG_COVER_PATH = "/og-cover.png";

export const metadata: Metadata = {
  metadataBase: new URL(SOCIAL_LINKS.HOMEPAGE),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: [
    "lịch sử việt nam",
    "lịch sử thế giới",
    "lịch sử địa phương",
    "34 tỉnh thành",
    "dòng thời gian lịch sử",
    "bản đồ lịch sử tương tác",
    "sơ đồ khái niệm ai",
    "lộ trình học lịch sử",
    "luyện đề lịch sử",
    "trợ lý ai lịch sử",
  ],
  authors: [{ name: "HISGO" }],
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SOCIAL_LINKS.HOMEPAGE,
    siteName: "HISGO",
    locale: "vi_VN",
    type: "website",
    images: [
      {
        url: OG_COVER_PATH,
        width: 1200,
        height: 630,
        alt: SITE_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_COVER_PATH],
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${merriweather.variable} ${notoSerif.variable} ${playfair.variable} font-sans h-full antialiased`}
    >
      <body className="min-h-full">
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
