"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { QuietTabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { TextField } from "@/components/ui/text-field";
import { cut, level } from "@/lib/teach/lines";
import type { Round } from "@/lib/teach/part";
import { CardBox } from "./card-box";
import { linesOf } from "./code-menu";
import { CodeLines, CodeSample } from "./code-sample";
import { CloseButton, NoteAction, Thinking } from "./note-box";
import { Picture } from "./picture";
import { Times } from "./times";
import type { Act, Answer, PartState } from "./use-part";
import { Words } from "./words";

interface Props {
  state: PartState;
  /** Where the lines are now. Null once they were changed. */
  now: { from: number; to: number } | null;
  langSlug: string;
  ai: boolean;
  runs: boolean;
  onAct: (act: Act, question?: string) => void;
  onUse: (code: string) => void;
  onClose: () => void;
}

const BUSY: Record<Act, string> = { explain: "Reading these lines", simplify: "Looking for a simpler way, and trying it out", values: "Running your code", ask: "Thinking about it" };

/** Help with the lines that were picked in the editor. */
export function PartCard({ state, now, langSlug, ai, runs, onAct, onUse, onClose }: Props) {
  const { part, act, busy, error, answer } = state;
  const where = linesOf(now ?? part);
  const tabs = [
    ...(ai ? [{ value: "explain", label: "Explain" }, { value: "simplify", label: "Simplify" }] : []),
    ...(runs ? [{ value: "values", label: "Values" }] : []),
    ...(ai ? [{ value: "ask", label: "Ask" }] : []),
  ];
  return (
    <CardBox label={`Help with ${where.toLowerCase()}`} showing={`${act} ${busy}`}>
      <Tabs value={act} onValueChange={(v) => onAct(v as Act)} className="grid grid-cols-[minmax(0,1fr)]">
        <header className="flex items-center gap-2 border-b border-line py-2 pr-2.5 pl-4">
          <div className="min-w-0 flex-1"><QuietTabList label={where} tabs={tabs} /></div>
          <CloseButton onClick={onClose} className="shrink-0" />
        </header>
        <TabPanel value={act} className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-3 pb-3.5 outline-none">
          <p className="flex items-center gap-2 text-small text-mute tabular-nums">
            <span aria-hidden className="h-3 w-[3px] rounded-full bg-mark-strong" />
            {now ? where : "These lines have changed since"}
          </p>
          {act === "ask" && <Question busy={busy} onAsk={(q) => onAct("ask", q)} />}
          <div aria-live="polite" className="grid grid-cols-[minmax(0,1fr)] gap-3 empty:hidden">
            {busy && <Thinking label={BUSY[act]} />}
            {error && <p className="text-bad">{error}</p>}
            {answer?.act === "explain" && <Explanation {...answer} />}
            {answer?.act === "simplify" && (
              <Simpler answer={answer} yours={cut(part.code, part.from, part.to)} langSlug={langSlug} onClose={onClose} onUse={now ? () => onUse(answer.value.code) : null} />
            )}
            {answer?.act === "values" && <Values {...answer} />}
            {answer?.act === "ask" && (
              <>
                <p className="text-pretty"><Words>{answer.value.say}</Words></p>
                {answer.value.code && <CodeSample code={answer.value.code} langSlug={langSlug} />}
                {answer.value.watch && <Watch>{answer.value.watch}</Watch>}
              </>
            )}
          </div>
          {error && act !== "ask" && <NoteAction className="justify-self-start" onClick={() => onAct(act)}>Try again</NoteAction>}
        </TabPanel>
      </Tabs>
    </CardBox>
  );
}

const Watch = ({ children }: { children: string }) => (
  <p className="text-pretty text-soft"><span className="font-medium text-warn">Watch out: </span><Words>{children}</Words></p>
);

const Explanation = ({ value: { does, bits, watch } }: Extract<Answer, { act: "explain" }>) => (
  <>
    <p className="text-pretty"><Words>{does}</Words></p>
    {bits.length > 0 && (
      <dl className="grid gap-2.5 border-t border-line pt-3">
        {bits.map((b) => (
          <div key={b.code}>
            <dt className="font-code text-[13px] wrap-anywhere">{b.code}</dt>
            <dd className="mt-0.5 text-pretty text-soft"><Words>{b.means}</Words></dd>
          </div>
        ))}
      </dl>
    )}
    {watch && <Watch>{watch}</Watch>}
  </>
);

const count = (code: string) => code.split("\n").filter((l) => l.trim()).length;

function Simpler({ answer: { value, same }, yours, langSlug, onUse, onClose }: { answer: Extract<Answer, { act: "simplify" }>; yours: string; langSlug: string; onUse: (() => void) | null; onClose: () => void }) {
  const [before, after] = [count(yours), count(value.code)];
  return (
    <>
      {!value.code && <h4 className="-mb-2 font-semibold">Already as simple as it gets</h4>}
      <p className="text-pretty"><Words>{value.say}</Words></p>
      {value.code && (
        <>
          {/* While its lines are there, it is written in among them. */}
          {!onUse && <div className="max-h-[min(36vh,340px)] overflow-y-auto rounded-[9px]"><CodeLines code={level(value.code)} langSlug={langSlug} label="Simpler" /></div>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {onUse && <Button look="primary" onClick={onUse}>Use it</Button>}
            {onUse && <Button onClick={onClose}>Keep mine</Button>}
            <span className={same ? "text-small text-ok" : "text-small text-warn"}>{same ? "Same results on the examples" : "Not tested, it couldn't be run"}</span>
            {after < before && <span className="ml-auto text-small text-mute tabular-nums">{before} lines to {after}</span>}
          </div>
        </>
      )}
      {value.look && <p className="border-t border-line pt-3 text-pretty text-soft"><span className="font-medium text-warn">Have a look: </span><Words>{value.look}</Words></p>}
    </>
  );
}

/** What the lines held, one time round after the other. */
function Values({ examples, error }: { examples: Round[][]; error: string }) {
  const [example, setExample] = useState(() => Math.max(0, examples.findIndex((e) => e.length)));
  const [time, setTime] = useState(0);
  const rounds = examples[example] ?? [];
  const at = Math.min(time, rounds.length - 1);
  const round = rounds[at];
  return (
    <>
      {error && <p className="text-pretty text-bad">Your code stopped: {error.split("\n")[0]}</p>}
      {examples.length > 1 && <Times label="Example" at={example} of={examples.length} onChange={(e) => (setExample(e), setTime(0))} />}
      {rounds.length > 1 && <Times label="Time round" at={at} of={rounds.length} onChange={setTime} />}
      {!round && !(error && !examples.length) && <p className="text-soft">These lines didn&apos;t run for this example.</p>}
      {round && !round.drawings.length && !round.values.length && <p className="text-soft">They ran, and hold nothing to show.</p>}
      {round && round.drawings.length > 0 && <Picture drawings={round.drawings} />}
      {round && round.values.length > 0 && (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-code text-[13px]">
          {round.values.map((v) => (
            <div key={v.name} className="contents">
              <dt className="text-mute">{v.name}</dt>
              <dd className="wrap-anywhere">
                {v.was && <><span className="text-mute">{v.was}</span><span aria-label="became" className="px-1.5 text-mute">→</span></>}
                <span className={v.was ? "font-semibold" : ""}>{v.now}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function Question({ busy, onAsk }: { busy: boolean; onAsk: (question: string) => void }) {
  const [question, setQuestion] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // The menu gives the focus back to the code first.
    const timer = setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(timer);
  }, []);
  const ask = (e: FormEvent) => {
    e.preventDefault();
    if (question.trim() && !busy) onAsk(question.trim());
  };
  return (
    <form onSubmit={ask} className="flex items-center gap-1.5">
      <TextField
        ref={input}
        aria-label="Your question about these lines"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        maxLength={300}
        autoComplete="off"
        placeholder="Why does this work?"
        className="flex-1"
      />
      <NoteAction type="submit" disabled={!question.trim() || busy}>Ask</NoteAction>
    </form>
  );
}
