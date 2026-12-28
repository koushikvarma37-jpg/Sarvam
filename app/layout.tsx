import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Lab Viva Coach",
  description: "Photograph your lab record, run the code, and check the output you wrote.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
