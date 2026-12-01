import type { ReactNode } from "react";
import home from "../data/layout/home.json";
import acne from "../data/layout/acne.json";
import combo4 from "../data/layout/combo-4-399k.json";
import combo9 from "../data/layout/combo-9-689k.json";
import hyal from "../data/layout/hyal-power.json";
import mesoless from "../data/layout/mesoless.json";
import pdrn from "../data/layout/pdrn.json";
import directory from "../data/layout/chi-nhanh.json";
import thanks from "../data/layout/thankyou.json";
import { OriginalInteractions } from "./original-interactions";

export const layouts = {
  home, acne, "combo-4-399k": combo4, "combo-9-689k": combo9,
  "hyal-power": hyal, mesoless, pdrn, "chi-nhanh": directory, thankyou: thanks,
};

export type LayoutSlug = keyof typeof layouts;

export function OriginalPage({ slug }: { slug: LayoutSlug }): ReactNode {
  const layout = layouts[slug];
  const hasCountdown = ["acne", "combo-4-399k", "combo-9-689k", "mesoless"].includes(slug);
  return <>
    <link rel="stylesheet" href="/layout/site.css" precedence="original" />
    {hasCountdown && <link rel="stylesheet" href="/layout/countdown.css" precedence="original" />}
    <div id="original-layout" className={layout.className} dangerouslySetInnerHTML={{ __html: layout.html }} />
    <OriginalInteractions slug={slug} />
  </>;
}
