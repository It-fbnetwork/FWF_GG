import type { Metadata } from "next";
import { notFound } from "next/navigation";
import data from "../../data/site.json";
import { layouts, OriginalPage, type LayoutSlug } from "../original-page";

type Props = { params: Promise<{ slug: string }> };
const slugs = Object.keys(layouts).filter((slug) => slug !== "home");
export const dynamicParams = false;

export function generateStaticParams() {
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "chi-nhanh") return { title: "Hệ thống chi nhánh" };
  if (slug === "thankyou") return { title: "Cảm ơn bạn", robots: { index: false } };
  return { title: data.pages[slug as keyof typeof data.pages]?.title };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!slugs.includes(slug)) notFound();
  return <OriginalPage slug={slug as LayoutSlug} />;
}
