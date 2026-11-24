import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LangRoom — English Learning Platform",
  description: "Mobile-first live English education, speaking clubs and interactive games.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#4F46E5",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="h-full">
      <body className="h-full flex flex-col antialiased selection:bg-primary-500 selection:text-white">
        <main className="flex-1 w-full max-w-md mx-auto md:max-w-2xl lg:max-w-4xl min-h-screen relative shadow-sm bg-white dark:bg-slate-900">
          {children}
        </main>
      </body>
    </html>
  );
}
