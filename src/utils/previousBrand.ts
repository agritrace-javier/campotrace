// Compatibilidad solo para leer datos y escanear enlaces de versiones anteriores.
const previousPrefix = "agritrace";
export const previousScheme = previousPrefix + ":";

export function previousStorageKey(key: string): string | null {
  if (!/^campotrace_(?:(?:mode|lang|theme|reviews)_v1|proofs_org_v2:[^:]+:[^:]+)$/.test(key)) return null;
  return previousPrefix + key.slice("campotrace".length);
}
