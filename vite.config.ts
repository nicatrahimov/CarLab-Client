import react from "@vitejs/plugin-react";
import { readFile, stat } from "node:fs/promises";
import { basename, extname, isAbsolute } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";

function localDemoFiles(demo: Record<string, string | undefined>): Plugin {
  const { CARLAB_DEMO_GLB: model, CARLAB_DEMO_POSTER: poster } = demo;
  const files = new Map([
    ["/__carlab_demo/model", { path: model, extension: ".glb", type: "model/gltf-binary" }],
    ["/__carlab_demo/poster", { path: poster, extension: ".png", type: "image/png" }]
  ]);
  const metadata = {
    "X-CarLab-Paint-Material": demo.CARLAB_DEMO_PAINT_MATERIAL,
    "X-CarLab-Wheel-Material": demo.CARLAB_DEMO_WHEEL_MATERIAL,
    "X-CarLab-Front-Axis": demo.CARLAB_DEMO_FRONT_AXIS,
    "X-CarLab-Exhaust-Node": demo.CARLAB_DEMO_EXHAUST_NODE,
    "X-CarLab-Angel-Eyes": demo.CARLAB_DEMO_ANGEL_EYES
  };
  const modelHeaders = Object.fromEntries(Object.entries(metadata).flatMap(([name, value]) => value ? [[name, encodeURIComponent(value)]] : []));

  return {
    name: "carlab-local-demo-files",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const source = request.url && files.get(request.url);
        if (!source) return next();
        const localHost = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(request.headers.host ?? "");
        const peer = request.socket.remoteAddress;
        if ((peer !== "127.0.0.1" && peer !== "::ffff:127.0.0.1") || !localHost) {
          response.writeHead(403).end();
          return;
        }
        if (request.method !== "GET" && request.method !== "HEAD") {
          response.writeHead(405, { Allow: "GET, HEAD" }).end();
          return;
        }
        if (!source.path || !isAbsolute(source.path) || extname(source.path).toLowerCase() !== source.extension) {
          response.writeHead(404).end();
          return;
        }
        try {
          const file = await stat(source.path);
          if (!file.isFile()) {
            response.writeHead(404).end();
            return;
          }
          const bytes = request.method === "HEAD" ? undefined : await readFile(source.path);
          const isModel = source.extension === ".glb";
          response.writeHead(200, {
            "Content-Type": source.type,
            "Content-Length": bytes?.length ?? file.size,
            "Cache-Control": "no-store",
            "Cross-Origin-Resource-Policy": "same-origin",
            "X-CarLab-File-Name": encodeURIComponent(basename(source.path)),
            "X-CarLab-Has-Poster": isModel && poster ? "1" : "0",
            ...(isModel ? modelHeaders : {})
          });
          response.end(bytes);
        } catch {
          response.writeHead(404).end();
        }
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const demo = loadEnv(mode, process.cwd(), "CARLAB_DEMO_");
  return {
    plugins: [react(), localDemoFiles(demo)],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:5180" }
    }
  };
});
