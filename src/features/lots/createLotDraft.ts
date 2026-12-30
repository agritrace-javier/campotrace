import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

// Text is committed synchronously in the input handler. Keep large data URLs
// out of sessionStorage, and never send a draft to the API.
const prefix = "campotrace:create:v1:";
const web = Platform.OS === "web" && typeof window !== "undefined";
const day = 86400000;
const empty = {
  selectedId: "", amount: "", amountUnit: "", productEn: "", productEs: "", origin: "", batch: "",
  notes: "", photoUris: [] as string[], pendingId: "",
};
type Draft = typeof empty;
type Status = "idle" | "stored" | "restored" | "unavailable" | "photos" | "writing";
type Header = Omit<Draft,"photoUris"> & { photoKey: string; count: number; at: number };

function photoStore<T>(op: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const req = indexedDB.open("campotrace-create-photos-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("photos");
    req.onerror = req.onblocked = () => reject(new Error("Photo storage unavailable"));
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction("photos", "readwrite");
        const store = tx.objectStore("photos");
        // Timestamp-prefixed random keys also let us collect abandoned tabs.
        store.delete(IDBKeyRange.upperBound(String(Date.now() - day) + ":~"));
        const result = op(store);
        tx.oncomplete = () => resolve(result.result);
        tx.onabort = () => reject(tx.error);
      } catch (e) { reject(e); }
      finally { db.close(); }
    };
  });
}
function forgetPhoto(key: string) {
  if (key) void photoStore(s => s.delete(key)).catch(() => {});
}
function discard(key: string) {
  if (!web) return;
  try {
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (raw) forgetPhoto(JSON.parse(raw).photoKey);
  } catch { /* Blocked storage must never prevent sign-out. */ }
}
export function clearCreateLotDrafts() {
  if (!web) return;
  try {
    for (let i = sessionStorage.length - 1; i >= 0; --i) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix)) discard(key);
    }
  } catch { /* Private browsing with storage disabled. */ }
}

export function useCreateLotDraft(scope: string | null, harvest: string | null) {
  const key = scope ? prefix + JSON.stringify([scope, harvest || null]) : "";
  const [owner, setOwner] = useState("");
  const [data, setData] = useState(empty);
  const [status, setStatus] = useState<Status>("idle");
  const value = useRef(empty);
  const photoKey = useRef("");
  const version = useRef(0);
  const current = useRef("");
  const dirty = (d: Draft) => !!(d.amount || d.productEn || d.productEs || d.batch || d.origin || d.notes || d.photoUris.length);

  useEffect(() => {
    current.current = key;
    const rev = ++version.current;
    let live = true;
    value.current = empty;
    photoKey.current = "";
    setData(empty); setStatus("idle"); setOwner("");
    async function read() {
      if (!web || !key) return;
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      const h: Header = JSON.parse(raw);
      if (!h || !Number.isFinite(h.at) || Date.now() - h.at >= day ||
        ![h.productEs,h.productEn,h.origin,h.batch,h.notes,h.selectedId,h.pendingId,h.photoKey].every(v=>typeof v==="string") ||
        !Number.isInteger(h.count) || h.count < 0 || h.count > 5) {
        discard(key); return;
      }
      const draft: Draft = {
        productEs:h.productEs, productEn:h.productEn, origin:h.origin, batch:h.batch,
        amount: typeof h.amount==="string" ? h.amount : "",
        amountUnit: typeof h.amountUnit==="string" ? h.amountUnit : "",
        notes:h.notes, selectedId:h.selectedId, pendingId:h.pendingId, photoUris:[],
      };
      let next: Status = "restored";
      if (h.count) {
        try {
          const list: unknown = await photoStore(s=>s.get(h.photoKey));
          if (!Array.isArray(list) || list.length!==h.count ||
            !list.every(v=>typeof v==="string" && /^data:image\/[\w.+-]+;base64,/i.test(v))) throw Error();
          draft.photoUris = list;
        } catch { next = "photos"; }
      }
      if (!live || rev !== version.current) return;
      photoKey.current = h.photoKey;
      value.current = draft;
      setData(draft); setStatus(next);
    }
    void read().catch(()=>{ if (live) setStatus("unavailable"); })
      .finally(()=>{ if (live) setOwner(key); });
    return () => { live = false; current.current = ""; version.current++; };
  }, [key]);

  function change(patch: Partial<Draft>) {
    if (!key || key !== current.current || owner !== key) return;
    const d = { ...value.current, ...patch };
    value.current = d;
    setData(d);
    if (!web) return;
    const {photoUris, ...fields} = d;
    const oldKey = photoKey.current;
    const changed = patch.photoUris !== undefined;
    try {
      if (changed) photoKey.current = photoUris.length
        ? Date.now() + ":" + crypto.randomUUID() : "";
      const h: Header = { ...fields, count: photoUris.length, photoKey: photoKey.current, at: Date.now() };
      sessionStorage.setItem(key, JSON.stringify(h));
    } catch {
      photoKey.current = oldKey;
      setStatus("unavailable");
      return;
    }
    if (changed) {
      const rev = ++version.current;
      forgetPhoto(oldKey);
      if (photoUris.length) {
        const target = photoKey.current;
        setStatus("writing");
        void photoStore(s=>s.put(photoUris,target)).then(()=>{
          if (rev === version.current) setStatus(s=>s==="writing"?"stored":s);
        }).catch(()=>{ if (rev===version.current) setStatus("photos"); });
        return;
      }
      setStatus("stored");
    } else {
      setStatus(s=>s==="writing" || s==="photos" ? s : "stored");
    }
  }
  function clear() {
    if (!key) return;
    discard(key);
    if (current.current === key) {
      version.current++;
      current.current = "";
      value.current = empty;
      setData(empty); setStatus("idle");
    }
  }
  return { data, ready: owner===key, change, clear, status, dirty: dirty(data) };
}
