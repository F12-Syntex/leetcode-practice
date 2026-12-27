"use client";

import Link from "next/link";
import { useApp } from "@/components/shell/app-state";
import { PageTitle, Screen } from "@/components/shell/screen";
import { buttonClass } from "@/components/ui/button";
import { reason } from "@/lib/refresh";
import { SkillMap } from "./skill-map";

export function SkillsScreen() {
  const { library } = useApp();
  const done = library?.tree.filter((b) => b.done).length ?? 0;
  return (
    <Screen
      bar={
        <>
          <PageTitle>Skill tree</PageTitle>
          <span className="whitespace-nowrap text-mute">{library && `${done} of ${library.tree.length} topics done`}</span>
          <span className="min-w-0 flex-1 truncate text-right text-mute max-md:invisible">{library?.next && reason(library.next)}</span>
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
