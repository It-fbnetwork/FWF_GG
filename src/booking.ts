import { campaigns, combos } from "./site";
import { getBookingBranches } from "./booking-branches";

import { appendBooking, type BookingEnv } from "./booking-sheet";
import { trackingFields } from "./booking-tracking";

export type { BookingEnv } from "./booking-sheet";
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

  if (field("website") || !sources.has(source) || name.length < 2 || name.length > 30 || !/^\+?\d{9,12}$/.test(phone)) {
    return invalid();
  }
  if (!city || !branch || (source === "home" && !combos.includes(combo))) return invalid();

  const email = env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (!email || !privateKey) {
    return error(503, "Kênh đăng ký trực tuyến chưa sẵn sàng. Vui lòng gọi 088 986 6666.");
  }
  try {
    const branches = await getBookingBranches();
    if (!Object.hasOwn(branches, city) || !branches[city].includes(branch)) {
      return error(400, "Danh sách chi nhánh đã thay đổi. Vui lòng tải lại trang và chọn cơ sở.");
    }
  } catch {
    return error(503, "Chưa tải được danh sách chi nhánh. Vui lòng thử lại sau.");
  }

  const tracking = Object.fromEntries(trackingFields.map((key) => [key, field(key).slice(0, 512)]));

  try {
    await appendBooking({ name, phone, branch, source, combo, tracking }, email, privateKey);
    return Response.json({ ok: true });
  } catch (cause) {
    if (cause instanceof Error && /^Google (Sheets|OAuth) HTTP \d{3}$/.test(cause.message)) {
      console.error(cause.message);
    }
    return error(502, "Không thể gửi đăng ký lúc này. Vui lòng thử lại hoặc gọi 088 986 6666.");
  }
}
