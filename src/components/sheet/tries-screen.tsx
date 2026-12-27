"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { practice, useApp } from "@/components/shell/app-state";
import { BarTitle, Message, Screen } from "@/components/shell/screen";
import { Button, buttonClass } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { ArrowsClockwiseIcon } from "@/components/ui/icons";
import { Tip } from "@/components/ui/tip";
import { ago, count, dayAndTime, languageName, minutes } from "@/lib/format";
import { LeetCodeError } from "@/lib/leetcode/error";
import type { SyncResult } from "@/lib/practice";
import type { Attempt } from "@/lib/types";
import { Cell, RowNumber, Sheet, SkeletonRows, type Column } from "./sheet";

type Key = "when" | "problem" | "result" | "lang" | "time" | "sent";
const COLUMNS: Column<Key>[] = [
  { key: "when", label: "When", className: "w-[14%]" },
  { key: "problem", label: "Problem", className: "w-[34%]" },
  { key: "result", label: "Result" },
  { key: "lang", label: "Language" },
  { key: "time", label: "Time", right: true },
  { key: "sent", label: "On LeetCode" },
];

/** Every try, newest first. */
export function TriesScreen() {
  const { library, status, show } = useApp();
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState({ text: "", bad: false });

  const tries = useMemo(
    () =>
      (library?.rows ?? [])
        .flatMap((r) => r.attempts.map((a) => ({ a, r })))
        .sort((x, y) => y.a.submittedAt - x.a.submittedAt || y.a.id - x.a.id),
    [library],
  );

  const sync = async () => {
    setSyncing(true);
    setMessage({ text: "", bad: false });
    try {
      setMessage({ text: describe(await practice.sync()), bad: false });
    } catch (error) {
      setMessage({ text: error instanceof LeetCodeError ? error.message : "Syncing failed. Try again.", bad: true });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Screen
      bar={
        <>
          <BarTitle>Tries</BarTitle>
          <p role="status" className={cx("ml-1 min-w-0 flex-1 truncate", message.bad ? "text-bad" : "text-mute")} title={message.text}>
            {message.text || (library && count(tries.length, "try", "tries"))}
          </p>
          {status &&
            (status.leetcode === "ready" ? (
              <Button onClick={sync} disabled={syncing}>
                <ArrowsClockwiseIcon size={16} className={syncing ? "animate-spin" : ""} />
                {syncing ? "Syncing" : "Sync"}
                <span className="-ml-[3px] max-md:hidden">with LeetCode</span>
              </Button>
            ) : (
              <Button onClick={() => show("settings")}>Connect LeetCode</Button>
            ))}
        </>
      }
    >
      {library && !tries.length ? (
        <Message title="No tries yet">
          <p>Every time you press Submit, the try is kept here with its code and how long it took.</p>
          {library.next && (
            <Link href={`/problems/${library.next.slug}`} className={buttonClass("primary")}>
              Start {library.next.title}
            </Link>
          )}
        </Message>
      ) : (
        <Sheet label="Every try, newest first" columns={COLUMNS} used={library ? tries.length : 12}>
          {!library && <SkeletonRows rows={12} columns={COLUMNS.length} />}
          {tries.map(({ a, r }, i) => (
            <tr key={a.id} className="group/row">
              <RowNumber n={i + 2} />
              <Cell>
                <Tip text={dayAndTime(a.submittedAt)}>
                  <span>{ago(a.submittedAt, library!.now)}</span>
                </Tip>
              </Cell>
              <Cell>
                <Link href={`/problems/${r.slug}?tab=tries`} prefetch={false} className="font-medium hover:text-accent">
                  {r.title}
                </Link>
              </Cell>
              <Cell className={RESULT_COLOR[a.status]}>
                {resultOf(a)}
                {a.usedHelp && <span className="text-mute">, with help</span>}
              </Cell>
              <Cell className="text-soft">{languageName(a.lang)}</Cell>
              <Cell right className="text-soft">{a.durationS === null ? "" : minutes(Math.max(1, Math.round(a.durationS / 60)))}</Cell>
              <Cell className="text-soft">{a.leetcodeId ? "Yes" : <Tip text={a.unsent}><span className="text-mute">Not sent</span></Tip>}</Cell>
            </tr>
          ))}
        </Sheet>
      )}
    </Screen>
  );
}

export const RESULT_COLOR: Record<Attempt["status"], string> = {
  accepted: "text-ok",
  failed: "text-bad",
  judging: "text-mute",
  unchecked: "text-mute",
};

/** "Accepted" is LeetCode's word, so a try only the examples checked says so. */
export function resultOf(a: Attempt): string {
  if (a.status === "judging") return "Waiting for LeetCode";
  if (a.status === "unchecked") return "Not checked";
  const tests = a.passed !== null && a.total ? `, ${a.passed} of ${a.total}` : "";
  return a.status === "failed" ? `${a.verdict}${tests}` : a.verdict;
}

function describe({ added, updated, more, waitingForDetails }: SyncResult): string {
  const news = added || updated ? [added && `${added} new`, updated && `${updated} updated`].filter(Boolean).join(", ") : "Up to date";
  const rest = more ? "There is older history left. Sync again to go on." : waitingForDetails ? `${count(waitingForDetails, "problem")} still to load. Sync again to go on.` : "";
  return rest ? `${news}. ${rest}` : news;
}
