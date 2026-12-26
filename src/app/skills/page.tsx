import type { Metadata } from "next";
import { SkillsScreen } from "@/components/skills/skills-screen";

export const metadata: Metadata = { title: "Skill tree" };

export default function Page() {
  return <SkillsScreen />;
}
