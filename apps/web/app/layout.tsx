import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "TodoApp — Personal & Work Tasks",
  description: "Todo CRUD with personal/work categories, comments, status, and AI agent configs",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Nav />
        <main>{children}</main>
      </body>
    </html>
  );
}
