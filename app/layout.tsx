import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Energy Signals",
  description:
    "A synthetic commercial-building electricity investigation dashboard.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
