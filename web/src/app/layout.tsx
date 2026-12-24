import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobMatch — Career Pipeline & Resume Skill Matcher",
  description:
    "ATS-style application funnel, resume skill parsing, and asynchronous skill-gap analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
