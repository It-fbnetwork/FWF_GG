import { serveVideo } from "../../src/video";

type Context = {
  request: Request;
  env: { ASSETS: { fetch(request: Request): Promise<Response> } };
};

export function onRequest({ request, env }: Context) {
  return serveVideo(request, async (part) => {
    const asset = await env.ASSETS.fetch(new Request(new URL(`/media/video-parts/${part}`, request.url)));
    if (!asset.ok) throw new Error("Video part unavailable");
    return new Uint8Array(await asset.arrayBuffer());
  });
}
