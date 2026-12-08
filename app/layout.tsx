import type { Metadata } from "next";
import "./globals.css";
import GlobalSidebar from "@/app/components/global-sidebar";
import LogoNavigation from "@/app/components/logo-navigation";

export const metadata: Metadata = {
  title: "LIV Oasis",
  description: "Group home staff documentation and incident reporting system"
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><GlobalSidebar /><LogoNavigation>{children}</LogoNavigation></body>
    </html>
  );
}

