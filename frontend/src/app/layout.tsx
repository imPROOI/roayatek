import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "./providers";
import { AuthProvider } from "./context/AuthContext";

export const metadata: Metadata = {
  title: "رؤيتك — ذكاء البيانات",
  description:
    "رؤيتك — اسحب وأفلت ملفات CSV أو Excel ودع الذكاء الاصطناعي يقوم بتنظيفها وتحليلها وإنشاء لوحات تحكم بسيطة فوراً — بدون أي كود.",
  keywords: ["تحليل بيانات", "ذكاء اصطناعي", "لوحة تحكم", "CSV"],
  openGraph: {
    title: "رؤيتك — ذكاء البيانات",
    description: "تحليل بيانات فوري بدون تعقيد.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="h-full" suppressHydrationWarning>
      <body className="min-h-full flex flex-col antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            {children}
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
