import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { VaultProvider } from "@/context/vault-context";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SecureVault — Personal Zero-Knowledge Password Manager",
  description:
    "A zero-knowledge personal password manager built with client-side Argon2id + AES-256-GCM encryption.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#0B1120] text-[#F8FAFC] font-sans selection:bg-[#3B82F6]/30 selection:text-[#F8FAFC]">
        <VaultProvider>{children}</VaultProvider>
      </body>
    </html>
  );
}
