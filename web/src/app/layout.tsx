import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobMatch — Application Tracker & Resume Matcher",
  description:
    "Track job applications, upload resumes, and analyze skill gaps powered by Next.js, TypeScript, FastAPI, PostgreSQL, and MongoDB.",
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
