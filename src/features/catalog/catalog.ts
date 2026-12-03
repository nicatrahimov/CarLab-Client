export type Vehicle = {
  id: string;
  version: number;
  displayName: string;
  makeId: string;
  seriesId: string;
  generationCode: string;
  hasBaseAsset: boolean;
};

export async function loadVehicles(signal?: AbortSignal, request: typeof fetch = fetch): Promise<Vehicle[]> {
  const response = await request("/api/catalog/vehicles", { signal });
  if (!response.ok) throw new Error(`Vehicle library request failed (${response.status}).`);
  return await response.json() as Vehicle[];
}
