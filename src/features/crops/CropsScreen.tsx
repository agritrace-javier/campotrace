import { useLocalSearchParams } from "expo-router";
import { GrowingDirectory } from "./GrowingDirectory";

export function CropsScreen() {
  const { fieldId } = useLocalSearchParams<{ fieldId?: string | string[] }>();
  return <GrowingDirectory harvests={false} parentId={typeof fieldId === "string" ? fieldId.trim() : ""} />;
}
