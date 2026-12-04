# CarLab Client

The local CarLab vehicle library uses React, TypeScript and Vite. The rendering stack is Three.js and React Three Fiber. The garage will use registered, pre-generated assets once the real E92/N52 base passes validation.

Use Node.js 22.12 or newer. Start CarLab-API on `127.0.0.1:5180`, then run:

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies the catalog route to the local API. Run `npm test` and `npm run build` to verify the client.

## Local 3D garage

Start the Vite dev server and open `http://127.0.0.1:5173/?demo`. Select or drop a self-contained glTF 2.0 `.glb` file. The garage frames the mesh automatically. Drag to orbit and scroll or pinch to zoom. Meshopt and Draco geometry use decoders bundled with Three.js. The file stays in browser memory and the garage works without the API. The production build omits the demo route.
