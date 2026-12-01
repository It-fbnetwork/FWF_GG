const endpoint = "https://cuahang.facewashfox.com/api/branches?published=true";
const refreshAfterMs = 60_000;

export type BranchDirectory = Record<string, string[]>;

let cache: { data: BranchDirectory; refreshAt: number } | undefined;
let pending: Promise<BranchDirectory> | undefined;

async function fetchBranches() {
  const response = await fetch(endpoint, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Branch API HTTP ${response.status}`);
  const body = await response.json();
  if (body?.success !== true || !Array.isArray(body.data)) throw new Error("Invalid branch directory");

  const groups = new Map<string, Set<string>>();
  for (const entry of body.data) {
    const name = typeof entry?.name === "string" ? entry.name.trim() : "";
    const city = typeof entry?.city === "string" ? entry.city.trim() : "";
    if (!name || !city) continue;

    const displayCity = city === "Hồ Chí Minh" ? "TP. Hồ Chí Minh" : city;
    const prefix = displayCity === "TP. Hồ Chí Minh" ? "TP.HCM" : displayCity;
    const label = `${prefix} - ${name}`;
    const options = groups.get(displayCity) ?? new Set<string>();
    options.add(label);
    groups.set(displayCity, options);
  }
  if (body.data.length && !groups.size) throw new Error("No valid branches in response");

  const data = Object.fromEntries([...groups].map(([city, values]) => [city, [...values]]));
  cache = { data, refreshAt: Date.now() + refreshAfterMs };
  return data;
}

export async function getBookingBranches() {
  if (cache && cache.refreshAt > Date.now()) return cache.data;
  pending ??= fetchBranches().finally(() => { pending = undefined; });
  return pending;
}

export async function respondWithBranches() {
  try {
    const branches = await getBookingBranches();
    return Response.json({ ok: true, branches });
  } catch {
    return Response.json({ ok: false, message: "Chưa tải được danh sách chi nhánh." }, { status: 503 });
  }
}
