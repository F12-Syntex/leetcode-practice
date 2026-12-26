"use client";

import Link from "next/link";
import { useApp } from "@/components/shell/app-state";
import { BarTitle, Screen } from "@/components/shell/screen";
import { buttonClass } from "@/components/ui/button";
import { SkillMap } from "./skill-map";

export function SkillsScreen() {
  const { library } = useApp();
  const done = library?.tree.filter((b) => b.done).length ?? 0;
  return (
    <Screen
      bar={
        <>
          <BarTitle>Skill tree</BarTitle>
          <span className="ml-1 whitespace-nowrap text-mute max-md:hidden">{library && `${done} of ${library.tree.length} topics done`}</span>
          <span className="flex-1" />
          {library?.next && (
            <Link href={`/problems/${library.next.slug}`} prefetch={false} className={buttonClass("primary", "md", "min-w-0 shrink!")}>
              <span className="truncate">Next: {library.next.title}</span>
            </Link>
          )}
        </>
      }
    >
      {library ? <SkillMap library={library} /> : <p role="status" className="sr-only">Loading the skill tree</p>}
    </Screen>
  );
}
