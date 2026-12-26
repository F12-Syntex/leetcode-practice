import type { Metadata } from "next";
import { TriesScreen } from "@/components/sheet/tries-screen";

export const metadata: Metadata = { title: "Tries" };

export default function Page() {
  return <TriesScreen />;
}
