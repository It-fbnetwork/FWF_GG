import type { Metadata } from "next";
import type { ReactNode } from "react";
import data from "../data/site.json";
import "./original.css";

export const metadata: Metadata = {
  title: { default: "Ưu đãi hấp dẫn tại Face Wash Fox", template: "%s | Face Wash Fox" },
  description: "Khám phá các ưu đãi rửa mặt công nghệ cao và đăng ký trải nghiệm tại Face Wash Fox.",
  icons: { icon: data.favicon },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="vi"><body>{children}</body></html>;
}
