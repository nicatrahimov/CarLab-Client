export type GarageAppearance = {
  paintId: string;
  wheelFinishId: string;
  exhaustFinishId: string;
  angelEyesOn: boolean;
};

export type GarageBuildTarget = { vehicleId: string; vehicleVersion: number; modelUrl: string };

export type GarageBuild = {
  schemaVersion: 1;
  target: GarageBuildTarget;
  appearance: GarageAppearance;
};

export const defaultAppearance: Readonly<GarageAppearance> = {
  paintId: "white",
  wheelFinishId: "original",
  exhaustFinishId: "original",
  angelEyesOn: false
};

export function readBuildAppearance(build: GarageBuild | undefined, target: GarageBuildTarget): Readonly<GarageAppearance> {
  if (build?.schemaVersion !== 1 || build.target.vehicleId !== target.vehicleId ||
    build.target.vehicleVersion !== target.vehicleVersion || build.target.modelUrl !== target.modelUrl) {
    return defaultAppearance;
  }
  return build.appearance;
}

export function updateGarageBuild(build: GarageBuild | undefined, target: GarageBuildTarget, change: Partial<GarageAppearance>): GarageBuild {
  return { schemaVersion: 1, target, appearance: { ...readBuildAppearance(build, target), ...change } };
}
