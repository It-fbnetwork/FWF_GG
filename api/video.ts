import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { serveVideo } from "../src/video";

export default {
  fetch(request: Request) {
    return serveVideo(request, (part) => readFile(join(process.cwd(), "public", "media", "video-parts", part)));
  },
};
