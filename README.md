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

For a demo that loads a file automatically, set `VITE_CARLAB_DEMO_DEFAULT=true` and `CARLAB_DEMO_GLB` to an absolute `.glb` path in `.env.local`. Set `CARLAB_DEMO_POSTER` to an absolute PNG path to show a still of the same model when WebGL2 is unavailable. Restart Vite after changing these settings. With the demo enabled, the home page opens the model and `/?library` opens the registered catalog. The configured files are served only by the local Vite dev server.

Set `CARLAB_DEMO_FRONT_AXIS` to `+x`, `-x`, `+z` or `-z` to enable exterior camera presets for the configured model. Set `CARLAB_DEMO_PAINT_MATERIAL` to the exact glTF body material name to enable **White**, **Black**, **Red** and **Millionaire Blue**. White is the default. Paint presets set color, metalness and roughness in memory and add a clearcoat to materials that support it. The studio uses softbox reflections, and paint changes preserve the original texture maps. A neutral base color texture gives the most faithful swatch colors.

Set `CARLAB_DEMO_WHEEL_MATERIAL` to a glTF material used only by the rims to enable **Polished Silver**, **Satin Bronze**, **Gunmetal** and **Satin Black**. The wheel swatches apply and restore finishes independently of the body paint. The supplied M3 uses `wheel` for its four rims.

The supplied M3 also supports these optional `.env.local` settings:

```dotenv
CARLAB_DEMO_EXHAUST_NODE=exhaust.smd
CARLAB_DEMO_ANGEL_EYES="lit.smd|lit_1.smd|72|288"
```

The exhaust setting names the tip mesh and enables stock, chrome, brushed titanium and black finishes. The angel-eye setting names the unlit and lit glTF nodes followed by the first halo geometry index and index count. Toggle **Angel eyes** to switch the rings and use **Front** and **Night** to inspect them.

Changing the configured demo vehicle reuses the same camera, studio, paint, wheel, exhaust and light controls. Set the new GLB's front axis, material names and supported node mappings for that vehicle. The garage shows only the controls that match the configured asset. The dev server currently provides one configured demo vehicle at a time. The local vehicle library shows a card for that vehicle and links it to the configured garage, including when the API catalog is empty. Manually opened GLBs get the general viewer controls, and registered catalog vehicles still need to be connected to the garage.

Switch between **Day** and **Night** to inspect the same paint under different studio lighting. **Photo mode** expands the scene to fill the browser window and keeps the current camera angle, zoom and finish. Select **Exit photo mode** or press `Escape` to return. When the 3D viewport has focus, use the arrow keys to orbit and `+` or `-` to zoom.
