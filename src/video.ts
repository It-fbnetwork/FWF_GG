import catalog from "./data/video-parts.json";

export type ReadPart = (name: string) => Promise<Uint8Array>;

function readRange(value: string, length: number) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value.trim());
  if (!match || (!match[1] && !match[2])) return null;

  if (!match[1]) {
    const size = Number(match[2]);
    return size ? { start: Math.max(0, length - size), end: length - 1 } : null;
  }

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), length - 1) : length - 1;
  return start <= end ? { start, end } : null;
}

export function serveVideo(request: Request, readPart: ReadPart) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const key = new URL(request.url).searchParams.get("clip");
  if (!key || !Object.hasOwn(catalog.videos, key)) return new Response(null, { status: 404 });

  const { length, sha256 } = catalog.videos[key as keyof typeof catalog.videos];
  const etag = `"${sha256}"`;
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
    "Content-Type": "video/mp4",
    ETag: etag,
  });

  if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });

  const ifRange = request.headers.get("If-Range");
  const rangeHeader = !ifRange || ifRange === etag ? request.headers.get("Range") : null;
  const range = rangeHeader ? readRange(rangeHeader, length) : { start: 0, end: length - 1 };
  if (!range) {
    headers.set("Content-Range", `bytes */${length}`);
    return new Response(null, { status: 416, headers });
  }

  const { start, end } = range;
  const status = rangeHeader ? 206 : 200;
  headers.set("Content-Length", String(end - start + 1));
  if (rangeHeader) headers.set("Content-Range", `bytes ${start}-${end}/${length}`);
  if (request.method === "HEAD") return new Response(null, { status, headers });

  let offset = start;
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const index = Math.floor(offset / catalog.partSize);
      const startOfPart = index * catalog.partSize;
      const data = await readPart(`${key}-${index}.bin`);
      if (cancelled) return;
      const expected = Math.min(catalog.partSize, length - startOfPart);
      if (data.byteLength !== expected) throw new Error("Invalid video part length");
      const part = data.subarray(offset - startOfPart, end - startOfPart + 1);
      controller.enqueue(part);
      offset += part.byteLength;
      if (offset > end) controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, { status, headers });
}
