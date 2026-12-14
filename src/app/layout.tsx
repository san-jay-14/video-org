import type { Metadata } from "next";
import { ThemeProvider, themeScript } from "@/components/theme";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/toaster";
import "./globals.css";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg";

export const metadata: Metadata = {
  title: { default: appName, template: `%s · ${appName}` },
  description: "Private video review for ad creatives.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <ThemeProvider>
          <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
