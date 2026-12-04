import type { AngelEyesOption, FrontAxis } from "../demo/garageControls";

export type Vehicle = {
  id: string;
  version: number;
  displayName: string;
  makeId: string;
  seriesId: string;
  generationCode: string;
  hasBaseAsset: boolean;
  garage?: VehicleGarage | null;
};

export type VehicleGarage = {
  modelUrl: string;
  posterUrl: string | null;
  profile: {
    frontAxis: FrontAxis | null;
    paintMaterial: string | null;
    wheelMaterial: string | null;
    exhaustNode: string | null;
    exhaustNodes?: string[] | null;
    angelEyes: AngelEyesOption | null;
  } | null;
};

export function searchVehicles(vehicles: Vehicle[], query: string): Vehicle[] {
  const normalize = (value: string) => value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "");
  const tokens = normalize(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!tokens.length) return vehicles;
  return vehicles.filter(vehicle => {
    const searchable = normalize(`${vehicle.displayName} ${vehicle.makeId} ${vehicle.seriesId} ${vehicle.generationCode}`);
    return tokens.every(token => searchable.includes(token));
  });
}

export async function loadVehicles(signal?: AbortSignal, request: typeof fetch = fetch): Promise<Vehicle[]> {
  const response = await request("/api/catalog/vehicles", { signal });
  if (!response.ok) throw new Error(`Vehicle library request failed (${response.status}).`);
  return await response.json() as Vehicle[];
}

export async function loadVehicle(id: string, signal?: AbortSignal, request: typeof fetch = fetch): Promise<Vehicle> {
  const response = await request(`/api/catalog/vehicles/${encodeURIComponent(id)}`, { signal });
  if (response.status === 404) throw new Error("This vehicle is unavailable.");
  if (!response.ok) throw new Error(`Vehicle catalog request failed (${response.status}).`);
  return await response.json() as Vehicle;
}
