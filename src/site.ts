import data from "./data/site.json";

export const campaigns = [
  ["acne", "ACNE"],
  ["mesoless", "Mesoless"],
  ["hyal-power", "Hyal Power Boost Pro"],
  ["pdrn", "PDRN Concentrate Nano Reboost"],
  ["combo-9-689k", "Combo 9"],
  ["combo-4-399k", "Combo 4"],
] as const;

export const branches: Record<string, string[]> = data.branches;
export const stores = data.stores;
export const combos = data.combos;
export type Store = (typeof stores)[number];

export function storeCity(store: Store) {
  if (store.region.endsWith("Bắc")) return store.district === "Hải Phòng" ? "Hải Phòng" : "Hà Nội";
  if (store.region.endsWith("Trung")) return store.district;
  return store.district.includes("Vũng Tàu") ? "Vũng Tàu" : "TP. Hồ Chí Minh";
}

export function storeBranch(store: Store) {
  const city = storeCity(store);
  const match = branches[city]?.find((branch) =>
    branch.toLocaleLowerCase("vi").includes(store.name.toLocaleLowerCase("vi")),
  );
  return match ?? store.name;
}
