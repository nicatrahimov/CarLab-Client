import react from "@vitejs/plugin-react";
import { readFile } from "node:fs/promises";
import { basename, extname, isAbsolute } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";

function localDemoFiles(model: string | undefined, poster: string | undefined): Plugin {
  const files = new Map([
    ["/__carlab_demo/model", { path: model, extension: ".glb", type: "model/gltf-binary" }],
    ["/__carlab_demo/poster", { path: poster, extension: ".png", type: "image/png" }]
  ]);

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
          const bytes = await readFile(source.path);
          response.writeHead(200, {
            "Content-Type": source.type,
            "Content-Length": bytes.length,
            "Cache-Control": "no-store",
            "Cross-Origin-Resource-Policy": "same-origin",
            "X-CarLab-File-Name": encodeURIComponent(basename(source.path)),
            "X-CarLab-Has-Poster": source.extension === ".glb" && poster ? "1" : "0"
          });
          response.end(request.method === "HEAD" ? undefined : bytes);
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
    plugins: [react(), localDemoFiles(demo.CARLAB_DEMO_GLB, demo.CARLAB_DEMO_POSTER)],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:5180" }
    }
  };
});
