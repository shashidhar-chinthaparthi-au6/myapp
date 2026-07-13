import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My App — Personal & Work Tasks",
  description: "Todos, finances, and AI assistants in one place",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
