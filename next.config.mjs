import constants from "next/constants.js";

/** @type {import('next').NextConfig} */
export default function config(phase) {
  const development = phase === constants.PHASE_DEVELOPMENT_SERVER;

  return {
    ...(development
      ? { pageExtensions: ["dev.ts", "tsx", "ts", "jsx", "js"] }
      : { output: "export" }),
    trailingSlash: true,
    images: { unoptimized: true },
  };
}
