export type Vehicle = {
  id: string;
  version: number;
  displayName: string;
  makeId: string;
  seriesId: string;
  generationCode: string;
  hasBaseAsset: boolean;
};

export type LocalDemoVehicle = { displayName: string; hasPoster: boolean };

export async function loadVehicles(signal?: AbortSignal, request: typeof fetch = fetch): Promise<Vehicle[]> {
  const response = await request("/api/catalog/vehicles", { signal });
  if (!response.ok) throw new Error(`Vehicle library request failed (${response.status}).`);
  return await response.json() as Vehicle[];
}

export async function loadLocalDemoVehicle(signal?: AbortSignal, request: typeof fetch = fetch): Promise<LocalDemoVehicle | null> {
  const response = await request("/__carlab_demo/model", { method: "HEAD", signal });
  const fileName = response.headers.get("X-CarLab-File-Name");
  if (!response.ok || !fileName) return null;
  const displayName = decodeURIComponent(fileName).replace(/\.glb$/i, "").trim();
  return displayName ? { displayName, hasPoster: response.headers.get("X-CarLab-Has-Poster") === "1" } : null;
}
