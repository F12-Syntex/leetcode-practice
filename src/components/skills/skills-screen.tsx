"use client";

import Link from "next/link";
import { useApp } from "@/components/shell/app-state";
import { PageTitle, Screen } from "@/components/shell/screen";
import { buttonClass } from "@/components/ui/button";
import { reason } from "@/lib/refresh";
import { LOOK, SkillSheet } from "./skill-sheet";

const KEY = [
  { look: LOOK.solved, label: "Solved" },
  { look: LOOK.redo, label: "Do again" },
  { look: `${LOOK.new} shadow-[inset_0_0_0_1px_var(--app-edge)]`, label: "Not done" },
];

export function SkillsScreen() {
  const { library } = useApp();
  const done = library?.tree.filter((b) => b.done).length ?? 0;
  return (
    <Screen
      bar={
        <>
          <PageTitle>Skill tree</PageTitle>
          <span className="whitespace-nowrap text-mute">{library && `${done} of ${library.tree.length} topics done`}</span>
          <ul aria-label="What the colours mean" className="ml-3 flex gap-4 text-mute max-lg:hidden">
            {KEY.map(({ look, label }) => (
              <li key={label} className="flex items-center gap-1.5 whitespace-nowrap">
                <i aria-hidden className={`size-3 rounded-[3px] ${look}`} />
                {label}
              </li>
            ))}
          </ul>
          <span className="min-w-0 flex-1 truncate text-right text-mute max-md:invisible">{library?.next && reason(library.next)}</span>
          {library?.next && (
            <Link href={`/problems/${library.next.slug}`} prefetch={false} className={buttonClass("primary", "md", "min-w-0 shrink!")}>
              <span className="truncate">Next: {library.next.title}</span>
            </Link>
          )}
        </>
      }
    >
      {!library && <p role="status" className="sr-only">Loading the skill tree</p>}
      <SkillSheet library={library} />
    </Screen>
  );
}
