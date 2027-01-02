import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI 연결",
  robots: { index: false },
};

export default function AiConnectLayout({ children }: { children: React.ReactNode }) {
  return children;
}
