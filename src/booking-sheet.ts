import { trackingFields } from "./booking-tracking";
import { combos } from "./site";

export type BookingEnv = {
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?: string;
};

const spreadsheetId = "1rIrX_F21HG88E2ktE388stV-a0h64VULptlICAeXLDU";
const sheetId = 1457866028;
const tokenUrl = "https://oauth2.googleapis.com/token";
const pageLabels: Record<string, string> = {
  acne: "Combo Acne",
  mesoless: "Combo Meso",
  "hyal-power": "Elastin Boost Pro",
  pdrn: "Nano Reboost",
  "combo-9-689k": "Combo 9",
  "combo-4-399k": "Combo 4",
  "chi-nhanh": "Trang chi nhánh",
};
const homeLabels: Record<string, string> = {
  [combos[0]]: "Combo PDRN",
  [combos[1]]: "Hyal Power Boost Pro",
  [combos[2]]: "Burnt Skin",
  [combos[3]]: "Combo 4",
  [combos[4]]: "Combo 9",
  [combos[5]]: "Combo Meso",
  [combos[6]]: "Combo Acne",
};

let cachedToken: { email: string; value: string; expiresAt: number } | undefined;
const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function getAccessToken(email: string, privateKey: string) {
  if (cachedToken?.email === email && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const iat = Math.floor(Date.now() / 1000);
  const claims = { iss: email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: tokenUrl, iat, exp: iat + 3600 };
  const unsigned = [
    base64Url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" }))),
    base64Url(encoder.encode(JSON.stringify(claims))),
  ].join(".");

  const pem = privateKey.replace(/\\n/g, "\n").replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const key = await crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(atob(pem), (character) => character.charCodeAt(0)),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned));
  const response = await fetch(tokenUrl, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${base64Url(new Uint8Array(signature))}`,
    }),
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Google OAuth HTTP ${response.status}`);
  const { access_token, expires_in } = await response.json() as { access_token?: string; expires_in?: number };
  if (!access_token) throw new Error("Google OAuth returned no access token");
  cachedToken = { email, value: access_token, expiresAt: Date.now() + Math.max(0, (expires_in ?? 60) - 60) * 1000 };
  return access_token;
}

type Booking = {
  name: string;
  phone: string;
  branch: string;
  source: string;
  combo: string;
  tracking: Partial<Record<(typeof trackingFields)[number], string>>;
};

export async function appendBooking(booking: Booking, email: string, privateKey: string) {
  const label = booking.source === "home" ? homeLabels[booking.combo] : pageLabels[booking.source];
  if (!label) throw new Error("Unknown landing page label");
  const sourceLabel = booking.source === "home" ? `${label} (page chính)` : label;
  const accessToken = await getAccessToken(email, privateKey);

  const localSeconds = Math.floor(Date.now() / 1000) + 7 * 60 * 60;
  const secondsPerDay = 86400;
  const date = Math.floor(localSeconds / secondsPerDay) + 25569;
  const time = (localSeconds % secondsPerDay) / secondsPerDay;
  const text = (value: string) => ({ userEnteredValue: { stringValue: value } });
  const number = (value: number, type: "DATE" | "TIME", pattern: string) => ({
    userEnteredValue: { numberValue: value },
    userEnteredFormat: { numberFormat: { type, pattern } },
  });
  const values = [
    text(booking.name),
    booking.phone.startsWith("+") ? text(booking.phone) : { userEnteredValue: { numberValue: Number(booking.phone) } },
    text(sourceLabel),
    text(booking.branch),
    number(date, "DATE", "d,mmm"),
    number(time, "TIME", "h:mm:ss"),
    ...Array.from({ length: 19 }, () => ({})),
    ...trackingFields.map((field) => booking.tracking[field] ? text(booking.tracking[field]) : {}),
  ];
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [{ appendCells: { sheetId, rows: [{ values }], fields: "userEnteredValue,userEnteredFormat.numberFormat" } }],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    if (response.status === 401) cachedToken = undefined;
    throw new Error(`Google Sheets HTTP ${response.status}`);
  }
}
