import type { Metadata } from "next";
import { ThemeProvider, themeScript } from "@/components/theme";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/toaster";
import "./globals.css";

// Switzer is served by Fontshare. The stylesheet is added from a script so it never blocks the first paint; until it arrives the system font shows.
const switzerScript = `var l=document.createElement("link");l.rel="stylesheet";l.href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600,700&display=swap";document.head.appendChild(l)`;

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg";

export const metadata: Metadata = {
  title: { default: appName, template: `%s · ${appName}` },
  description: "Private video review for ad creatives.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: switzerScript }} />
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
