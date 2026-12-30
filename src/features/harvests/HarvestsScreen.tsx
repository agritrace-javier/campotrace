import { useLocalSearchParams } from "expo-router";
import { GrowingDirectory } from "../crops/GrowingDirectory";

export function HarvestsScreen() {
  const { plantingId } = useLocalSearchParams<{ plantingId?: string | string[] }>();
  return <GrowingDirectory harvests parentId={typeof plantingId === "string" ? plantingId.trim() : ""} />;
}
