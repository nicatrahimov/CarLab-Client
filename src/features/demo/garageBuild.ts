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

export type GarageBuildAction = { type: "change"; change: Partial<GarageAppearance> } | { type: "undo" | "redo" | "reset" };

export type GarageBuildHistory = {
  current: GarageBuild;
  past: readonly GarageAppearance[];
  future: readonly GarageAppearance[];
};

export const defaultAppearance: Readonly<GarageAppearance> = {
  paintId: "white",
  wheelFinishId: "original",
  exhaustFinishId: "original",
  angelEyesOn: false
};

const appearanceKeys = ["paintId", "wheelFinishId", "exhaustFinishId", "angelEyesOn"] as const;
export const garageHistoryLimit = 50;

export function garageBuildKey(target: GarageBuildTarget): string {
  return JSON.stringify([target.vehicleId, target.vehicleVersion, target.modelUrl]);
}

export function parseGarageBuild(value: unknown): GarageBuild | undefined {
  if (!value || typeof value !== "object") return;
  const { schemaVersion, target, appearance } = value as Partial<GarageBuild>;
  if (schemaVersion !== 1 || !target || !appearance || typeof target.vehicleId !== "string" ||
    !Number.isSafeInteger(target.vehicleVersion) || target.vehicleVersion < 1 || typeof target.modelUrl !== "string" ||
    typeof appearance.paintId !== "string" || typeof appearance.wheelFinishId !== "string" ||
    typeof appearance.exhaustFinishId !== "string" || typeof appearance.angelEyesOn !== "boolean") return;
  return { schemaVersion, target, appearance };
}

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

export function hasCustomAppearance(appearance: Readonly<GarageAppearance>): boolean {
  return appearanceKeys.some(key => appearance[key] !== defaultAppearance[key]);
}

export function applyGarageBuildAction(history: GarageBuildHistory | undefined, target: GarageBuildTarget, action: GarageBuildAction): {
  history: GarageBuildHistory; change: Partial<GarageAppearance>;
} | undefined {
  const matched = history && garageBuildKey(history.current.target) === garageBuildKey(target) ? history : undefined;
  const current = matched?.current ?? updateGarageBuild(undefined, target, {});
  const before = current.appearance;
  const past = matched?.past ?? [];
  const future = matched?.future ?? [];

  if (action.type === "undo") {
    const appearance = past.at(-1);
    if (!appearance) return;
    return {
      history: { current: { ...current, appearance }, past: past.slice(0, -1), future: [before, ...future] },
      change: changedAppearance(before, appearance)
    };
  }

  if (action.type === "redo") {
    const appearance = future[0];
    if (!appearance) return;
    return {
      history: { current: { ...current, appearance }, past: [...past, before], future: future.slice(1) },
      change: changedAppearance(before, appearance)
    };
  }

  const appearance = action.type === "change" ? { ...before, ...action.change } : { ...defaultAppearance };
  const change = changedAppearance(before, appearance);
  if (Object.keys(change).length === 0) return;
  return {
    history: { current: { ...current, appearance }, past: [...past, before].slice(-garageHistoryLimit), future: [] },
    change: action.type === "reset" ? appearance : change
  };
}

function changedAppearance(before: GarageAppearance, after: GarageAppearance): Partial<GarageAppearance> {
  return Object.fromEntries(appearanceKeys.filter(key => before[key] !== after[key]).map(key => [key, after[key]]));
}
