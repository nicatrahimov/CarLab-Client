# CarLab Client

The CarLab vehicle library uses React, TypeScript and Vite. Its 3D garage uses Three.js and React Three Fiber. Select a vehicle with a 3D preview to open its registered, pre-generated model.

Use Node.js 22.12 or newer. Start CarLab-API on `127.0.0.1:5180`, then run:

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies the catalog route to the local API. Run `npm test` and `npm run build` to verify the client.

## 3D garage

The library requests `/api/catalog/vehicles`. A vehicle card opens `/?vehicle=<id>`, where the garage requests `/api/catalog/vehicles/<id>` and downloads the versioned GLB returned by the API. The optional poster appears in the library and provides a WebGL2 fallback. Failed asset downloads and invalid models show a status in the garage.

Set the vehicle's front axis, glTF material names and supported node mappings in its registered `viewer` profile. Camera, paint, wheel, exhaust and lamp controls use the matched data for each vehicle. Finish changes preserve the model's texture maps. A neutral base color texture gives the most faithful paint colors.

In development, `/?demo` opens a local GLB picker. Set `VITE_CARLAB_DEFAULT_VEHICLE` to a registered ID in `.env.local` to use that URL as a shortcut to its API-backed garage. The library remains the home page.

Switch between **Day** and **Night** to inspect the same paint under different studio lighting. **Photo mode** expands the scene to fill the browser window and keeps the current camera angle, zoom and finish. Select **Exit photo mode** or press `Escape` to return. When the 3D viewport has focus, use the arrow keys to orbit and `+` or `-` to zoom.
