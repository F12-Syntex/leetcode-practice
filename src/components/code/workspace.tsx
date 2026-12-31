"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, type ReactNode, useState } from "react";
import { practice, SETTINGS, store, useApp, useSetting } from "@/components/shell/app-state";
import { BarTitle, Screen } from "@/components/shell/screen";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { PauseIcon, PlayIcon } from "@/components/ui/icons";
import { Kbd } from "@/components/ui/kbd";
import { TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { useEscape } from "@/components/ui/use-escape";
import { usePhone } from "@/components/ui/use-media";
import type { CodeContext } from "@/lib/ai/help";
import { writtenHelp } from "@/lib/builtin";
import { clock, minutes } from "@/lib/format";
import { htmlToText } from "@/lib/html";
import { topicOf } from "@/lib/library";
import { getReady, runsHere } from "@/lib/run";
import { TARGET_MINUTES } from "@/lib/schedule";
import { movedLines, sameCode } from "@/lib/teach/lines";
import type { Attempt, Problem } from "@/lib/types";
import { AskBox } from "./ask-box";
import { codeFor, type Start } from "./code-screen";
import { DEFAULT_PREFS, Editor, type EditorHandle } from "./editor";
import { EditorBar } from "./editor-bar";
import type { Dress } from "./editor-dress";
import { EditorNote, notePlace } from "./editor-note";
import { NotePane } from "./note-pane";
import { ProblemPane } from "./problem-pane";
import { ReadState } from "./read-state";
import { Stage } from "./stage";
import { TriesPane } from "./tries-pane";
import { useAutoNote } from "./use-auto-note";
import { useCheck, type Check } from "./use-check";
import { useCodingTime } from "./use-coding-time";
import { useFollow } from "./use-follow";
import { useLesson } from "./use-lesson";
import { useReading } from "./use-reading";
import { REVIEWED } from "./editor-theme";
import { ReviewCard } from "./review-card";
import type { Card } from "./margin";
import { CodeMenu, type MenuSpot } from "./code-menu";
import { PartCard } from "./part-card";
import { usePart, type Act, type PartState } from "./use-part";
import { useReview, type Reviewed, type View } from "./use-review";
import { useSpeed } from "./use-speed";
import { useSteps } from "./use-steps";

const TABS = ["problem", "note", "tries"] as const;
export type Tab = (typeof TABS)[number] | "code";

interface Props {
  problem: Problem;
  start: Start;
  /** Starts over with other code. Everything here belongs to one language. */
  onLoad: (start: Start) => void;
}

export function Workspace({ problem, start, onLoad }: Props) {
  const { slug } = problem;
  const router = useRouter();
  const { library, status, open } = useApp();
  const phone = usePhone();
  const asked = useSearchParams().get("tab");
  const [chosen, setTab] = useState<Tab>(() => start.tab ?? TABS.find((t) => t === asked) ?? "problem");
  const tab = chosen === "code" && !phone ? "problem" : chosen;

  const editor = useRef<EditorHandle>(null);
  const { lang } = start;
  const [saved, setPrefs] = useSetting(SETTINGS.editor, DEFAULT_PREFS);
  const prefs = saved ?? DEFAULT_PREFS;
  const time = useCodingTime(slug);
  const check = useCheck(problem);
  const [code, setCode] = useState(start.code);
  const [walking, setWalking] = useState(false);
  const [shown, setShown] = useSetting(SETTINGS.steps, true);
  const [size, setSize] = useState(3);
  const { note: autoNote, write: writeNote, undo: undoNote, clear: clearNote } = useAutoNote(slug);

  const row = library?.bySlug.get(slug);
  const connected = status?.leetcode === "ready";
  const target = row?.took ?? TARGET_MINUTES[problem.difficulty];
  const languages = problem.snippets.map((s) => ({ value: s.langSlug, label: s.lang }));
  const langName = languages.find((l) => l.value === lang)?.label ?? lang;

  const ai = status?.ai ?? false;
  const starter = problem.snippets.find((s) => s.langSlug === lang)?.code ?? "";
  const blank = !code.trim() || sameCode(code, starter);
  const reading = useReading(problem, lang, code, starter);
  const lesson = useLesson(problem, lang, code, walking);
  const speed = useSpeed(problem, lang);
  useEffect(() => getReady(problem, lang), [problem, lang]);
  const { fast } = speed;
  const review = useReview(problem);
  const { reviewed } = review;
  /** Asking for these before solving means the solve wasn't unaided. */
  const countHelp = () => void store.updateSession(slug, () => ({ usedHelp: true }));
  /** The line a question is asked under. */
  const [asking, setAsking] = useState<number | null>(null);
  /** The steps were closed with Esc. They stay closed, and nothing is read for them, until you ask for them. */
  const [away, setAway] = useState(false);
  const wanted = Boolean(shown) && !away;
  const showSteps = wanted && ai && !walking && !fast && !reviewed && !blank;
  /** The code was changed after it was checked, so what the check said may not be true any more. */
  const changedSince = check.checked !== "" && !sameCode(check.checked, code);
  /** Looking at a problem costs nothing. It starts reading once you write. */
  const following = showSteps && (reading.read !== null || code !== start.code || check.checked !== "");

  const context = useCallback(
    (): CodeContext => ({
      title: problem.title,
      difficulty: problem.difficulty,
      topic: topicOf(problem),
      text: htmlToText(problem.content),
      lang: langName,
      code: editor.current?.text() ?? "",
      verdict: check.verdict(editor.current?.text() ?? ""),
    }),
    [problem, langName, check],
  );

  /** The menu on highlighted code, and the help with it. It stays where it was while it closes. */
  const [menu, setMenu] = useState<{ spot: MenuSpot; open: boolean } | null>(null);
  const help = usePart(problem, lang, context);
  const part = help.state;
  const runs = runsHere(problem, lang);
  const actOn = (act: Act, question = "", on = part?.part) => {
    if (!on) return;
    // Seeing your own values isn't being helped.
    if (act !== "values" && !check.passed) countHelp();
    void help.go(on, act, question);
  };

  const steps = useSteps(reading, code, showSteps, check.note?.kind === "failed", () => !check.passed && countHelp(), (id) => void reading.draw(context(), id));
  const read = () => void reading.start(context(), check.checked === code ? check.failing() : null);
  const unfinished = useFollow(reading, following, code, editor, read);

  /** Why it failed, and the steps that go with it. */
  const lookInto = (text: string) => {
    void reading.explain({ ...context(), code: text }, check.failing());
    if (shown && !away && !editor.current?.mistake()) void reading.start({ ...context(), code: text }, check.failing());
  };

  const clear = () => {
    speed.close();
    check.clear();
  };
  const load = async (next: string, text?: string, at = tab) => {
    const loaded = text ?? (await codeFor(problem, next));
    void store.updateSession(slug, () => ({ lang: next }));
    void store.saveSetting(SETTINGS.lang, next);
    onLoad({ lang: next, code: loaded, tab: at });
  };

  const run = async () => {
    time.stop();
    speed.close();
    const text = editor.current!.text();
    const result = await check.run(lang, text, connected);
    if (!phone) setTab("problem");
    if (result && !result.ok && !walking) lookInto(text);
  };

  const submit = async () => {
    time.stop();
    speed.close();
    clearNote();
    const text = editor.current!.text();
    await time.save();
    const tried = await check.submit({ lang, code: text, durationS: time.read() ? Math.ceil(time.read() / 1000) : null, connected });
    if (tried?.status === "accepted" || tried?.status === "failed") setWalking(false);
    if (tried?.status === "failed") lookInto(text);
    if (tried?.status !== "accepted") return;
    if (ai) void review.start(tried, context(), connected, true);
    await time.reset();
    // The setting is on until it is turned off.
    if (ai && (await store.setting<boolean>(SETTINGS.autoNotes)) !== false) void writeNote({ ...context(), code: text });
  };

  const learn = () => {
    if (!check.passed) countHelp();
    void lesson.start(context(), starter);
  };
  const walk = () => {
    if (walking) return setWalking(false);
    clear();
    setWalking(true);
    if (!lesson.started) learn();
  };
  const leave = () => {
    setWalking(false);
    editor.current?.element()?.focus();
  };
  const closeAsk = () => {
    setAsking(null);
    editor.current?.element()?.focus({ preventScroll: true });
  };
  const toggleAsk = () => (asking === null ? setAsking(editor.current?.line() ?? 1) : closeAsk());
  const hideSteps = () => setAway(true);
  // In the code Esc is also how you get out of the editor, so it only leaves the lesson from outside it.
  useEscape(walking, leave, (focused) => !focused?.closest(".cm-editor"));
  useEscape(steps.cards.length > 0 && !part && !reviewed, hideSteps);
  useEscape(fast !== null, speed.close);
  useEscape(check.note !== null, check.closeNote);
  useEscape(reviewed !== null, review.close);
  useEscape(part !== null, help.close);

  /** Redoing a problem starts without the old solution in sight. Looking at it, or at its review, counts as help. */
  const redoing = row !== undefined && row.solved && !row.finished;
  const reviewOld = (a: Attempt) => {
    if (redoing) countHelp();
    if (phone) setTab("code");
    setWalking(false);
    speed.close();
    check.closeNote();
    void review.start(a, context(), connected, a.lang === lang && a.code === code);
  };
  /** Undo brings back what was there. */
  const useBetter = (better: string) => {
    countHelp();
    putIn(reviewed!.attempt.lang, better);
  };

  const seeSpeed = () => {
    setWalking(false);
    check.closeNote();
    setSize(3);
    void speed.start(context());
  };

  /** Puts other code in the editor. Undo brings back what was there. */
  const putIn = (itsLang: string, text: string) => {
    if (phone) setTab("code");
    if (itsLang === lang) {
      editor.current?.replaceAll(text);
      editor.current?.element()?.focus({ preventScroll: true });
    }
    else void store.saveDraft(slug, itsLang, text, Date.now()).then(() => load(itsLang, text, phone ? "code" : tab));
  };

  const remove = async () => {
    await store.removeProblem(slug);
    router.push("/");
  };

  const next = library?.next && library.next.slug !== slug ? library.next : null;
  /** Undo brings back what was there. */
  const startOver = () => {
    clear();
    editor.current?.replaceAll(starter);
  };
  const reviewing = !fast && !walking && reviewed ? place(reviewed, code, review.at, review.view, (
    <ReviewCard
      reviewed={reviewed}
      at={review.at}
      view={review.view}
      now={library?.now ?? 0}
      onAt={review.setAt}
      onView={review.setView}
      onClose={review.close}
      onAgain={() => reviewOld(reviewed.attempt)}
      onUse={useBetter}
    />
  )) : null;
  const partNow = part && whereNow(part, code);
  const [showFrom, showTo] = reviewing?.lines ?? [0, 0];
  useEffect(() => {
    if (showFrom) editor.current?.show(showFrom, showTo);
  }, [showFrom, showTo]);
  const busy = check.busy !== null;
  const written = code.split("\n");
  const marked = !walking && ai && !blank && reading.read !== null;
  const all = marked ? Array.from({ length: written.length }, (_, i) => i + 1) : [];
  const { changed } = reading;
  const picking = part && partCard(part, partNow, (
    <PartCard
      state={part}
      now={partNow}
      langSlug={lang}
      ai={ai}
      runs={runs}
      onAct={actOn}
      onUse={(better) => {
        if (partNow) editor.current?.replaceLines(partNow.from, partNow.to, better);
        help.close();
        editor.current?.element()?.focus({ preventScroll: true });
      }}
      onClose={() => {
        help.close();
        editor.current?.element()?.focus({ preventScroll: true });
      }}
    />
  ));
  const plain = reviewing || picking;
  const dress = useSame<Dress>({
    read: plain ? [] : all.filter((n) => !changed.includes(n) && written[n - 1].trim()),
    changed: marked && !plain ? changed : [],
    look: steps.look ?? (check.note?.kind === "failed" && !changedSince ? (reading.wrongIn(check.note.code)?.line ?? null) : null),
    focus: steps.focus,
    steps: picking?.colors ?? reviewing?.colors ?? steps.colors,
    held: picking ? [] : steps.held,
    counts: (fast?.code === code && fast.runs[Math.min(size, fast.runs.length - 1)]?.counts) || null,
  });
  return (
    <Screen
      bar={
        <>
          <BarTitle>{problem.title}</BarTitle>
          <Chip check={check} changed={changedSince} onClick={() => {
            setTab(phone && check.note?.kind !== "solved" ? "code" : "problem");
            check.openNote();
          }} />
          <span className="flex-1" />
          <span
            className={cx("mr-1 flex items-center gap-1.5 whitespace-nowrap tabular-nums max-md:hidden", time.ms > target * 60_000 ? "text-warn" : time.going ? "text-fg" : "text-mute")}
            title="Counts only while you write code"
          >
            {time.ms > 0 && !time.going && <PauseIcon size={14} aria-label="Paused" />}
            {clock(time.ms)} of {minutes(target)}
          </span>
          <Button onClick={run} disabled={busy}>
            <PlayIcon size={16} />
            {check.busy === "run" ? "Running" : "Run"}
            <span className="-mr-1 ml-[3px] flex gap-0.5 max-lg:hidden">
              <Kbd>Ctrl</Kbd>
              <Kbd>↵</Kbd>
            </span>
          </Button>
          <Button look="primary" onClick={submit} disabled={busy}>
            {check.busy === "submit" ? "Checking" : "Submit"}
          </Button>
        </>
      }
    >
      <div className={cx("grid h-full grid-rows-[minmax(0,1fr)] max-md:flex max-md:flex-col", walking ? "grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]" : "grid-cols-[minmax(310px,31%)_minmax(0,1fr)]")}>
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className={cx("flex min-h-0 flex-col border-r border-line max-md:border-r-0", walking && "hidden", tab !== "code" && "max-md:flex-1")}>
          <div className="flex h-12 shrink-0 items-center border-b border-line px-gutter">
            <TabList
              tabs={[
                { value: "problem", label: "Problem" },
                ...(phone ? [{ value: "code", label: "Code" }] : []),
                { value: "note", label: "Note" },
                { value: "tries", label: "Tries" },
              ]}
            />
          </div>
          <TabPanel value="problem" className="min-h-0 flex-1 overflow-auto px-gutter pt-4 pb-6 outline-none">
            <ProblemPane key={problem.source} problem={problem} result={check.result} changed={changedSince} context={context} />
          </TabPanel>
          <TabPanel value="note" className="flex min-h-0 flex-1 flex-col px-gutter pt-4 pb-6 outline-none">
            <NotePane
              slug={slug}
              title={problem.title}
              auto={autoNote}
              onWrite={status?.ai && row?.attempts.length ? () => void writeNote(context()) : null}
            />
          </TabPanel>
          <TabPanel value="tries" className="min-h-0 flex-1 overflow-auto px-gutter pt-4 pb-6 outline-none">
            <TriesPane attempts={row?.attempts ?? []} connected={connected} hide={redoing} onLook={countHelp} onReview={ai ? reviewOld : null} onUse={(a) => putIn(a.lang, a.code)} onSend={(id) => practice.send(id)} onRemove={remove} />
          </TabPanel>
        </Tabs>

        <section aria-label="Code" data-changed={changedSince || undefined} className={cx("grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[48px_minmax(0,1fr)]", walking || tab === "code" ? "max-md:flex-1" : "max-md:hidden")}>
          <EditorBar
            editor={editor}
            lang={lang}
            languages={languages}
            prefs={prefs}
            onLanguage={(l) => void load(l)}
            onPrefs={setPrefs}
            state={ai && (
              <ReadState
                reading={reading}
                following={following}
                unfinished={unfinished}
                reviewedAt={review.seen?.code === code ? review.seen.at : null}
                reviewing={reviewed !== null && !reviewed.review && !reviewed.error && reviewed.attempt.code === code}
                blank={blank}
                lines={written.length}
                walking={walking ? (lesson.lesson.write && !lesson.lesson.write.goals ? "when you ask" : "as you type") : null}
                onRead={() => {
                  review.close();
                  setAway(false);
                  setShown(true);
                  read();
                }}
              />
            )}
            walking={walking}
            onWalk={walk}
            steps={wanted && !reviewed}
            onSteps={ai && !walking ? (on) => {
              setAway(false);
              if (on) review.close();
              setShown(on);
            } : null}
            asking={asking !== null}
            onAsk={toggleAsk}
            onStartOver={startOver}
          />
          <Editor
            ref={editor}
            initial={start.code}
            lang={lang}
            signature={problem.signature}
            prefs={prefs}
            note={notePlace(check.note, fast, blank && !walking && !reviewed)}
            dress={dress}
            cards={picking ? [picking.card] : reviewing ? [reviewing.card] : steps.cards}
            onChange={(text) => {
              setCode(text);
              void store.saveDraft(slug, lang, text, Date.now());
            }}
            onRun={() => !busy && void run()}
            onSubmit={() => !busy && void submit()}
            onAsk={toggleAsk}
            onMenu={(spot) => setMenu({ spot, open: true })}
            ask={asking === null ? null : { line: asking, box: <AskBox langName={langName} langSlug={lang} context={context} onClose={closeAsk} /> }}
          >
            <EditorNote
              check={check.note}
              fast={fast}
              size={size}
              onSize={setSize}
              reviewing={reviewed !== null}
              onReview={(a) => void review.start(a, context(), connected, true)}
              onSpeed={seeSpeed}
              onCloseSpeed={speed.close}
              ai={ai}
              blank={blank}
              dueIn={row?.dueIn ?? null}
              next={next}
              onWalk={walk}
              onNext={() => next && open(next.slug)}
              autoNote={autoNote}
              onReadNote={() => setTab("note")}
              onUndoNote={(before) => void undoNote(before)}
              onClose={check.closeNote}
              fail={{ changed: changedSince, reading: ai ? reading : null, onHelp: countHelp, onRead: () => void reading.explain(context(), check.failing(), true), onRun: () => !busy && void run() }}
            />
          </Editor>
          {menu && (
            <CodeMenu
              spot={menu.spot}
              open={menu.open}
              onClose={() => setMenu({ ...menu, open: false })}
              ai={ai}
              runs={runs}
              onAct={(act) => {
                editor.current?.settle();
                actOn(act, "", { ...menu.spot.picked, code });
              }}
              onComment={() => editor.current?.comment()}
              onCut={() => editor.current?.copy(true)}
              onCopy={() => editor.current?.copy(false)}
              editor={() => editor.current?.element() ?? null}
            />
          )}
        </section>

        {walking && (
          <div className="min-h-0 max-md:flex-[1.4]">
            <Stage
              state={lesson}
              problem={problem}
              ai={ai}
              langSlug={lang}
              hints={writtenHelp(slug)?.hints ?? []}
              blank={blank}
              passes={lesson.passes}
              starter={starter}
              onCheck={() => void lesson.check(context())}
              onSimpler={(at, now, wrong) => void lesson.simplify(context(), at, now, wrong)}
              onRetry={learn}
              onSetup={() => router.push("/settings")}
              onSubmit={() => !busy && void submit()}
              onSpeed={seeSpeed}
              onStartOver={() => {
                setWalking(false);
                startOver();
              }}
              onLeave={leave}
            />
          </div>
        )}
      </div>
    </Screen>
  );
}

/** Where the review goes: beside the lines of the improvement that is shown, as they are numbered now. */
function place({ attempt, inEditor, review }: Reviewed, code: string, at: number, view: View, node: ReactNode): { card: Card; colors: number[]; lines: [number, number] | null } {
  const moved = inEditor && review ? movedLines(attempt.code, code) : null;
  const colors: number[] = [];
  const all = (review?.changes ?? []).map((c, i) => {
    const own = Array.from({ length: c.to - c.from + 1 }, (_, k) => moved?.get(c.from + k) ?? 0).filter(Boolean);
    if (view === "improve" ? i === at : view === "code") own.forEach((n) => (colors[n] = REVIEWED));
    return own;
  });
  const own = view === "improve" ? (all[at] ?? []) : [];
  const lines: [number, number] | null = own.length ? [own[0], own.at(-1)!] : null;
  return {
    card: { key: "review", line: lines?.[0] ?? 1, to: lines?.[1] ?? (inEditor ? code.trimEnd().split("\n").length : 1), color: REVIEWED, float: true, loose: !lines, node },
    colors: Array.from(colors, (c) => c ?? 0),
    lines,
  };
}

/** Where the picked lines are now. Null once one of them was changed. */
function whereNow({ part }: PartState, code: string): { from: number; to: number } | null {
  const moved = movedLines(part.code, code);
  const from = moved.get(part.from);
  const length = part.to - part.from + 1;
  return from && Array.from({ length }, (_, i) => moved.get(part.from + i)).every((n, i) => n === from + i) ? { from, to: from + length - 1 } : null;
}

function partCard({ part }: PartState, now: { from: number; to: number } | null, node: ReactNode): { card: Card; colors: number[] } {
  const colors: number[] = [];
  if (now) for (let n = now.from; n <= now.to; n++) colors[n] = REVIEWED;
  return { card: { key: "part", line: now?.from ?? part.from, to: now?.to ?? part.to, color: REVIEWED, float: true, loose: !now, node }, colors: Array.from(colors, (c) => c ?? 0) };
}

/** The same object until something in it changes, so the editor isn't redrawn on every render. */
function useSame<T>(value: T): T {
  const [kept, setKept] = useState(value);
  if (JSON.stringify(kept) === JSON.stringify(value)) return kept;
  setKept(value);
  return value;
}

const CHIP = { ok: "bg-ok-tint text-ok", bad: "bg-bad-tint text-bad", wait: "bg-warn-tint text-warn", plain: "bg-track text-mute" };

/** What the last Run or Submit said, beside the title. */
function Chip({ check, changed, onClick }: { check: Check; changed: boolean; onClick: () => void }) {
  const said = check.summary();
  // An old verdict on new code reads as if the new code has it.
  const { text, tone } = changed && said.text && !check.busy ? ({ text: "Changed since you ran it", tone: "plain" } as const) : said;
  return (
    <span role="status" className="min-w-0">
      {text && (
        <button
          type="button"
          onClick={onClick}
          className={cx(
            "block h-6 max-w-full truncate rounded-full px-[9px] leading-6 font-medium",
            CHIP[tone],
          )}
        >
          {text}
        </button>
      )}
    </span>
  );
}
