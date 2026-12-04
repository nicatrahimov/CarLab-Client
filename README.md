# CarLab Client

CarLab combines the vehicle library and 3D garage in one React, TypeScript and Vite workspace. The 3D viewer uses Three.js and React Three Fiber. Open **Vehicle library** in the header and search by make, model, or generation to switch the registered model in place.

Use Node.js 22.12 or newer. Start CarLab-API on `127.0.0.1:5180`, then run:

```powershell
npm ci
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies the catalog route to the local API. Run `npm test` and `npm run build` to verify the client.

## 3D garage

The library requests `/api/catalog/vehicles` and the workspace initially selects an available model. Selecting a vehicle updates the address to `/?vehicle=<id>` and requests `/api/catalog/vehicles/<id>` without reloading the page. The garage downloads the versioned GLB returned by the API. The optional poster appears in the library, while the GLB loads, and as a WebGL2 fallback.

Set the vehicle's front axis, glTF material names and supported node mappings in its registered `viewer` profile. Camera, paint, wheel, exhaust and lamp controls use the matched data for each vehicle. Finish changes preserve the model's texture maps. A neutral base color texture gives the most faithful paint colors.

The garage automatically saves each registered vehicle's paint, wheel finish, exhaust finish and angel-eye setting in this browser's IndexedDB. Drafts are restored after switching vehicles or reopening the page. Each draft references its exact vehicle and base asset versions. A new version starts with the default appearance, and a damaged draft falls back to defaults.

**Undo** and **Redo** track up to 50 appearance edits per registered vehicle while the workspace is open. **Reset look** restores the garage's appearance defaults as one reversible edit. The current appearance is saved after each of these actions.

In development, open **Local GLB** to select or drop a self-contained GLB in the same workspace. Set `VITE_CARLAB_DEFAULT_VEHICLE` to a registered ID in `.env.local` to prefer that vehicle on the home page and use `/?demo` as its shortcut. With no default, `/?demo` opens the local picker.

Switch between **Day** and **Night** to inspect the same paint under different studio lighting. **Photo mode** expands the scene to fill the browser window and keeps the current camera angle, zoom and finish. Select **Exit photo mode** or press `Escape` to return. When the 3D viewport has focus, use the arrow keys to orbit and `+` or `-` to zoom.
