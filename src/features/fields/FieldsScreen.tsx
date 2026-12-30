import { useLocalSearchParams } from "expo-router";
import { FarmDirectory } from "../farms/FarmDirectory";

export function FieldsScreen() {
  const { farmId } = useLocalSearchParams<{ farmId?: string | string[] }>();
  return <FarmDirectory farmId={typeof farmId === "string" ? farmId.trim() : ""} />;
}
