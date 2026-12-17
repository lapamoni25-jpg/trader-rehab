import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Trader Rehab — Trade with intention",
  description: "A private trading journal to help you review, learn, and grow.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
