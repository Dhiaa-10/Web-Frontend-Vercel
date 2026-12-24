import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { SettingsProvider } from "@/context/SettingsContext";
import { NotificationProvider } from "@/context/NotificationContext";
import { MotionProvider } from "@/components/motion";

export const metadata: Metadata = {
  title: "Hawiyati | منظومة هويتي الموحدة",
  description: "بوابة تسجيل الدخول الموحدة لمنظومة هويتي الوطنية",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F8F7" },
    { media: "(prefers-color-scheme: dark)", color: "#121718" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=IBM+Plex+Sans:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F6F8F7] dark:bg-[#121718] text-[#163D42] dark:text-[#F4F7F7] antialiased">
        <MotionProvider>
          <AuthProvider>
            <SettingsProvider>
              <NotificationProvider>
                {children}
              </NotificationProvider>
            </SettingsProvider>
          </AuthProvider>
        </MotionProvider>
      </body>
    </html>
  );
}

