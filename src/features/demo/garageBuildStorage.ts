import { garageBuildKey, parseGarageBuild, updateGarageBuild, type GarageAppearance, type GarageBuild, type GarageBuildTarget } from "./garageBuild";

const storeName = "drafts";
let connection: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  if (connection) return connection;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("Garage storage is unavailable."));
      return;
    }

    const request = globalThis.indexedDB.open("carlab-garage", 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Garage storage is blocked by another tab."));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      const clearConnection = () => {
        if (connection === opening) connection = undefined;
      };
      database.onclose = clearConnection;
      database.onversionchange = () => {
        database.close();
        clearConnection();
      };
      resolve(database);
    };
  });
  connection = opening;
  void opening.catch(() => {
    if (connection === opening) connection = undefined;
  });
  return opening;
}

export async function loadGarageBuild(target: GarageBuildTarget): Promise<GarageBuild | undefined> {
  const database = await openDatabase();
  const key = garageBuildKey(target);
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, "readonly").objectStore(storeName).get(key);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const build = parseGarageBuild(request.result);
      resolve(build && garageBuildKey(build.target) === key ? build : undefined);
    };
  });
}

export async function saveGarageBuild(target: GarageBuildTarget, change: Partial<GarageAppearance>): Promise<void> {
  const database = await openDatabase();
  const key = garageBuildKey(target);
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, "readwrite");
    const store = transaction.objectStore(storeName);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Garage changes could not be saved."));

    const request = store.get(key);
    // Keep the read and write together so updates from different tabs can merge.
    request.onsuccess = () => store.put(updateGarageBuild(parseGarageBuild(request.result), target, change), key);
  });
}
