"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { practice, SETTINGS, store } from "@/components/shell/app-state";
import { BarTitle, Message, Screen } from "@/components/shell/screen";
import { Button, buttonClass } from "@/components/ui/button";
import { LeetCodeError } from "@/lib/leetcode/error";
import type { Attempt, Problem } from "@/lib/types";
import { CodeSkeleton } from "./code-skeleton";
import { Workspace, type Tab } from "./workspace";

export function CodeScreen({ slug }: { slug: string }) {
  const problem = useLiveQuery(() => store.problem(slug), [slug]);
  const [error, setError] = useState("");
  const [again, setAgain] = useState(0);

  useEffect(() => {
    let live = true;
    practice.open(slug).then(
      () => store.saveSetting(SETTINGS.lastOpened, slug),
      (e) => live && setError(e instanceof LeetCodeError ? e.message : "Couldn't open this problem."),
    );
    return () => {
      live = false;
    };
  }, [slug, again]);

  if (problem && problem.source !== "outline") return <Loaded problem={problem} />;
  return (
    <Screen bar={<div className="min-w-0 flex-1">{error && <BarTitle>Problem not loaded</BarTitle>}</div>}>
      {error ? (
        <Message title="Couldn't load this problem">
          <p>{error}</p>
          <div className="flex gap-2">
            <Button
              look="primary"
              onClick={() => {
                setError("");
                setAgain((n) => n + 1);
              }}
            >
              Try again
            </Button>
            <a href={`https://leetcode.com/problems/${encodeURIComponent(slug)}/`} target="_blank" rel="noreferrer" className={buttonClass()}>
              Open it on LeetCode
            </a>
          </div>
        </Message>
      ) : (
        <CodeSkeleton />
      )}
    </Screen>
  );
}

export interface Start {
  lang: string;
  code: string;
  /** Which tab is open. */
  tab?: Tab;
  /** A review that was open for this code. */
  review?: Attempt;
}

/** Works out which language and code to start from, then hands over to the workspace. */
function Loaded({ problem }: { problem: Problem }) {
  const [start, setStart] = useState<Start | null>(null);
  const [version, setVersion] = useState(0);
  const { slug } = problem;

  useEffect(() => {
    let live = true;
    void (async () => {
      const languages = problem.snippets.map((s) => s.langSlug);
      const wanted = [(await store.session(slug))?.lang, await store.setting<string>(SETTINGS.lang), "javascript"];
      const lang = wanted.find((l) => l && languages.includes(l)) ?? languages[0] ?? "javascript";
      const code = await codeFor(problem, lang);
      if (live) setStart((s) => s ?? { lang, code });
    })();
    return () => {
      live = false;
    };
  }, [slug, problem]);

  if (!start) {
    return (
      <Screen bar={<div className="min-w-0 flex-1"><BarTitle>{problem.title}</BarTitle></div>}>
        <CodeSkeleton />
      </Screen>
    );
  }
  return (
    <Workspace
      key={version}
      problem={problem}
      start={start}
      onLoad={(next) => {
        setStart(next);
        setVersion(version + 1);
      }}
    />
  );
}

export const codeFor = async (problem: Problem, lang: string) =>
  (await store.draft(problem.slug, lang)) ?? problem.snippets.find((s) => s.langSlug === lang)?.code ?? "";
