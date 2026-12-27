"use client";

import { useState } from "react";
import { useApp } from "@/components/shell/app-state";
import { RESULT_COLOR, resultOf } from "@/components/sheet/tries-screen";
import { cx } from "@/components/ui/cx";
import { CaretRightIcon } from "@/components/ui/icons";
import { ago, dayAndTime, languageName, minutes } from "@/lib/format";
import type { Attempt } from "@/lib/types";
import { NoteAction } from "./note-box";

interface TriesPaneProps {
  /** Oldest first. */
  attempts: Attempt[];
  connected: boolean;
  /** The problem is being redone, so solutions stay out of sight until asked for. */
  hide: boolean;
  onLook: () => void;
  /** Null without AI. */
  onReview: ((a: Attempt) => void) | null;
  onUse: (a: Attempt) => void;
  onSend: (id: number) => Promise<Attempt>;
  onRemove: () => void;
}

export function TriesPane({ attempts, onRemove, ...rest }: TriesPaneProps) {
  const { library } = useApp();
  if (!attempts.length) {
    return (
      <div className="grid justify-items-start gap-3">
        <p className="text-mute">No tries yet. Each Submit is kept here with its code.</p>
        <NoteAction onClick={onRemove}>Remove from my problems</NoteAction>
      </div>
    );
  }
  return (
    <ol>
      {attempts.toReversed().map((a) => (
        <Try key={a.id} a={a} now={library!.now} {...rest} />
      ))}
    </ol>
  );
}

function Try({ a, now, connected, hide, onLook, onReview, onUse, onSend }: { a: Attempt; now: number } & Omit<TriesPaneProps, "attempts" | "onRemove">) {
  const [sending, setSending] = useState(false);
  const [looked, setLooked] = useState(false);
  const solved = a.status === "accepted";
  const hidden = hide && solved && !looked;
  const facts = [
    a.durationS !== null && minutes(Math.max(1, Math.round(a.durationS / 60))),
    languageName(a.lang),
    a.usedHelp && "with help",
    [a.runtime, a.memory].filter(Boolean).join(", "),
  ].filter(Boolean);

  const send = async () => {
    setSending(true);
    await onSend(a.id).finally(() => setSending(false));
  };

  return (
    <li className="border-t border-line first:border-t-0">
      <details className="group/try">
        <summary className="flex cursor-pointer list-none items-start gap-2 py-2.5 [&::-webkit-details-marker]:hidden">
          <CaretRightIcon size={14} className="mt-[3px] shrink-0 text-mute transition-transform group-open/try:rotate-90" />
          <span className="min-w-0">
            <span className={cx("font-medium", RESULT_COLOR[a.status])}>{resultOf(a)}</span>
            <span className="block text-[13px] text-mute" title={dayAndTime(a.submittedAt)}>
              {[ago(a.submittedAt, now), ...facts].join(", ")}
            </span>
          </span>
        </summary>
        <div className="grid gap-2 pb-4 pl-[22px]">
          {a.detail && <pre className="max-h-40 overflow-auto font-mono text-small whitespace-pre-wrap text-bad">{a.detail}</pre>}
          {hidden ? (
            <p className="text-pretty text-mute">Hidden while you redo this one. Looking at it, or at its review, counts as help.</p>
          ) : (
            <pre className="max-h-80 overflow-auto rounded-control bg-track px-3 py-2.5 font-mono text-small">{a.code}</pre>
          )}
          {a.unsent && <p className="text-[13px] text-mute">Not on LeetCode: {a.unsent.replace(/\.?$/, ".")}</p>}
          <div className="flex flex-wrap gap-1.5">
            {solved && onReview && a.code.trim() && <NoteAction onClick={() => onReview(a)}>Review it</NoteAction>}
            {hidden ? (
              <NoteAction
                onClick={() => {
                  setLooked(true);
                  onLook();
                }}
              >
                Show it
              </NoteAction>
            ) : (
              <NoteAction onClick={() => onUse(a)}>Use this code</NoteAction>
            )}
            {!a.leetcodeId && connected && (
              <NoteAction onClick={send} disabled={sending}>
                {sending ? "Sending" : "Send to LeetCode"}
              </NoteAction>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}
