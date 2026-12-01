import { branches, campaigns, combos, storeBranch, storeCity, stores } from "./site";

export type BookingEnv = { BOOKING_WEBHOOK_URL?: string; BOOKING_WEBHOOK_TOKEN?: string };
const sources = new Set<string>(["home", "chi-nhanh", ...campaigns.map(([slug]) => slug)]);
const error = (status: number, message: string) => Response.json({ ok: false, message }, { status });
const invalid = () => error(400, "Vui lòng kiểm tra thông tin đăng ký.");

export async function handleBooking(request: Request, env: BookingEnv) {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") return error(403, "Yêu cầu không hợp lệ.");
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return invalid();

  const body = await request.text().catch(() => "");
  if (body.length > 4096) return error(413, "Thông tin đăng ký quá dài.");
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return invalid();
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return invalid();

  const fields = data as Record<string, unknown>;
  const field = (key: string) => typeof fields[key] === "string" ? fields[key].trim() : "";
  const name = field("name");
  const phone = field("phone").replace(/[ .()-]/g, "");
  const city = field("city");
  const branch = field("branch");
  const source = field("source");
  const combo = field("combo");
  const store = field("store");

  if (field("website") || !sources.has(source) || name.length < 2 || name.length > 30 || !/^\+?\d{9,12}$/.test(phone)) {
    return invalid();
  }
  if (source === "chi-nhanh") {
    if (!stores.some((item) => item.name === store && storeCity(item) === city && storeBranch(item) === branch)) return invalid();
  } else if (!Object.hasOwn(branches, city) || !branches[city].includes(branch)) {
    return invalid();
  }
  if (source === "home" && !combos.includes(combo)) return invalid();

  if (!env.BOOKING_WEBHOOK_URL) return error(503, "Kênh đăng ký trực tuyến chưa sẵn sàng. Vui lòng gọi 088 986 6666.");

  try {
    const url = new URL(env.BOOKING_WEBHOOK_URL);
    if (url.protocol !== "https:") return error(503, "Kênh đăng ký trực tuyến chưa sẵn sàng.");
    const headers = new Headers({ "Content-Type": "application/json" });
    if (env.BOOKING_WEBHOOK_TOKEN) headers.set("Authorization", `Bearer ${env.BOOKING_WEBHOOK_TOKEN}`);

    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name, phone, city, branch, source,
        ...(source === "home" && { combo }),
        ...(source === "chi-nhanh" && { store }),
      }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) return error(502, "Gửi đăng ký chưa thành công. Vui lòng thử lại.");
    return Response.json({ ok: true });
  } catch {
    return error(502, "Không thể gửi đăng ký lúc này. Vui lòng thử lại hoặc gọi 088 986 6666.");
  }
}
