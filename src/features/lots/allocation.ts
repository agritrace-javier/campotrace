import type { Harvest } from "../harvests/harvestsService";
import type { Lot } from "./lots";

// Do arithmetic in thousandths. numeric(14,3) fits exactly at this scale as an integer.
const mills = (n: number) => Math.round(n * 1000);
export function mass(n: number, unit: string, es: boolean) {
  return n.toLocaleString(es ? "es-SV" : "en-US", { maximumFractionDigits: 3 }) + " " + unit;
}
export function lotMass(lot: Lot, es: boolean) {
  return lot.allocation_quantity != null && lot.allocation_unit
    ? mass(lot.allocation_quantity,lot.allocation_unit,es)
    : es ? "Cantidad pendiente" : "Quantity pending";
}
export function balanceText(h: Harvest, es: boolean) {
  if (h.allocated == null || h.pending_count == null) return es ? "Saldo sin consultar" : "Balance unavailable";
  const assigned = (es ? "Asignado " : "Allocated ") + mass(h.allocated,h.unit,es);
  return assigned + "  ·  " + (h.pending_count || h.available == null
    ? (es ? "Lotes sin cantidad " : "Lots missing quantity ") + h.pending_count
    : (es ? "Disponible " : "Available ") + mass(h.available,h.unit,es));
}

export function allocation(h: Harvest | undefined, text: string, es: boolean,
  previous?: number | null, draftUnit?: string) {
  // undefined = new lot, null = historic lot pending reconciliation
  const error = (msg:string) => ({message:msg, amount:undefined, remaining:undefined});
  if (!h || h.allocated == null || h.pending_count == null || !Number.isFinite(h.allocated) ||
      !Number.isInteger(h.pending_count) || !Number.isFinite(h.quantity))
    return error(es ? "Actualiza el saldo de la cosecha." : "Refresh the harvest balance.");
  if (previous === undefined && !h.is_active)
    return error(es ? "Cosecha inactiva." : "Inactive harvest.");
  if (previous === undefined && h.pending_count > 0)
    return error(es ? "Edita los lotes anteriores y completa sus cantidades antes de crear otro."
      : "Edit earlier lots and enter their quantities before creating another lot.");
  const pending = h.pending_count - (previous === null ? 1 : 0);
  if (pending < 0 || mills(h.allocated)<mills(previous ?? 0))
    return error(es ? "Vuelve a abrir el lote para actualizar su cantidad." : "Reopen this lot for its latest quantity.");
  const room = mills(h.quantity) - mills(h.allocated) + mills(previous ?? 0);
  const cap = !h.is_active && previous != null ? Math.min(room - pending,mills(previous)) : room - pending;
  if (cap <= 0) return error(es ? "No hay saldo para otro lote." : "No balance left for another lot.");
  const value = text.trim();
  if (value && draftUnit && draftUnit !== h.unit)
    return error(es ? "La unidad cambió. Vuelve a escribir la cantidad." : "Unit changed. Re-enter the quantity.");
  if (!/^\d{1,11}([.,]\d{1,3})?$/.test(value) || Number(value.replace(",", ".")) <= 0)
    return error(es ? "Indica una cantidad positiva con hasta 3 decimales, sin separar los miles."
      : "Enter a positive amount with up to 3 decimal places and no thousands separator.");
  const amount = Number(value.replace(",", "."));
  if (mills(amount)>cap)
    return error((es ? "Máximo para este lote " : "Maximum for this lot ") + mass(cap/1000,h.unit,es));
  return {message:"",amount,remaining:pending ? undefined : (room - mills(amount))/1000};
}
export function allocationError(message: string, es: boolean) {
  if (/CT69_STALE/.test(message)) return es ? "Otra persona cambió la cantidad. Vuelve a abrir el lote." :
    "The quantity was changed elsewhere. Reopen the lot.";
  if (/CT69_|ct69_amount_valid|40001|40P01/.test(message)) return es ?
    "No se guardó. Actualiza el saldo y revisa la unidad, los lotes pendientes y la cantidad." :
    "Not saved. Refresh the balance and check the unit, pending lots and amount.";
  return message;
}
