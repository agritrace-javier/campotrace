import { supabase } from "../../services/supabase/client";
import type { Harvest } from "../harvests/harvestsService";
import type { Planting } from "../crops/plantingsService";
import type { CropType } from "../crops/cropTypesService";
import type { Field } from "../fields/fieldsService";
import type { Farm } from "../farms/types";

type Common = "id" | "name" | "organization_id" | "is_active";
type Rows = {
  harvests: Pick<Harvest, Common | "planting_id" | "harvest_date" | "quantity" | "unit">;
  plantings: Pick<Planting, Common | "field_id" | "crop_type_id" | "variety" | "established_on" | "ended_on" | "growing_method">;
  crop_types: Pick<CropType, Common>;
  fields: Pick<Field, Common | "farm_id" | "code">;
  farms: Pick<Farm, Common | "municipality" | "region" | "country">;
};
const common = "id,organization_id,name,is_active";
const columns = {
  harvests: common + ",planting_id,harvest_date,quantity,unit",
  plantings: common + ",field_id,crop_type_id,variety,established_on,ended_on,growing_method",
  crop_types: common,
  fields: common + ",farm_id,code",
  farms: common + ",municipality,region,country",
};

export type History = {
  farm: Rows["farms"];
  field: Rows["fields"];
  crop: Rows["crop_types"];
  planting: Rows["plantings"];
  harvest: Rows["harvests"];
};

// Follow the lot's stored foreign keys only. Never guess a relationship from a name or date.
export async function readHistory(orgId:string, harvestId:string, signal:AbortSignal):Promise<History|null> {
  async function one<K extends keyof Rows>(table:K, id:string):Promise<Rows[K]|null> {
    if (!orgId.trim() || !id?.trim() || signal.aborted) return null;
    const {data,error} = await supabase.from(table).select(columns[table])
      .eq("organization_id",orgId).eq("id",id).abortSignal(signal).maybeSingle();
    if (signal.aborted) return null;
    if (error) throw new Error("History read failed");
    const row = data as Rows[K] | null;
    if (!row || row.id!==id || row.organization_id!==orgId) return null;
    return row;
  }

  const harvest = await one("harvests",harvestId);
  if (!harvest) return null;
  const planting = await one("plantings",harvest.planting_id);
  if (!planting) return null;
  const [field,crop] = await Promise.all([
    one("fields",planting.field_id), one("crop_types",planting.crop_type_id),
  ]);
  if (!field || !crop) return null;
  const farm = await one("farms",field.farm_id);
  if (!farm || signal.aborted) return null;
  return {farm,field,crop,planting,harvest};
}
