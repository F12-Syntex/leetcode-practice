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
import { editView, movedLines, sameCode } from "@/lib/teach/lines";
import { placeOf, standings, type Change, type Standing } from "@/lib/teach/review";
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
import { ReviewPane } from "./review-pane";
import { RewriteCard } from "./rewrite-card";
import type { Card } from "./margin";
import { CodeMenu, type MenuSpot } from "./code-menu";
import { PartCard } from "./part-card";
import { usePart, type Act, type PartState } from "./use-part";
import { useReview } from "./use-review";
import { useSpeed } from "./use-speed";
import { useSteps } from "./use-steps";

const TABS = ["problem", "note", "tries", "review"] as const;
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
  const review = useReview(problem);
  const { reviewed } = review;
  const tab = (chosen === "code" && !phone) || (chosen === "review" && !reviewed) ? "problem" : chosen;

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
  /** Asking for these before solving means the solve wasn't unaided. */
  const countHelp = () => void store.updateSession(slug, () => ({ usedHelp: true }));
  /** The line a question is asked under. */
  const [asking, setAsking] = useState<number | null>(null);
  /** The steps were closed with Esc. They stay closed, and nothing is read for them, until you ask for them. */
  const [away, setAway] = useState(false);
  const wanted = Boolean(shown) && !away;
  const showSteps = wanted && ai && !walking && !fast && tab !== "review" && !review.rewriting && !blank;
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
  const load = async (next: string, text?: string, at = tab, review?: Attempt) => {
    const loaded = text ?? (await codeFor(problem, next));
    void store.updateSession(slug, () => ({ lang: next }));
    void store.saveSetting(SETTINGS.lang, next);
    onLoad({ lang: next, code: loaded, tab: at, review });
  };

  const run = async () => {
    time.stop();
    speed.close();
    const text = editor.current!.text();
    const result = await check.run(lang, text, connected);
    if (!phone) setTab("problem");
    if (result && !result.ok && !walking) lookInto(text);
  };

  const startReview = (a: Attempt) => {
    if (!phone) setTab("review");
    void review.start(a, context(), connected);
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
    if (ai) startReview(tried);
    await time.reset();
    // The setting is on until it is turned off.
    if (ai && (await store.setting<boolean>(SETTINGS.autoNotes)) !== false) void writeNote({ ...context(), code: text });
  };

  // The review comes along when its solution is opened in another language. It is kept, so this asks nothing.
  const { start: startAgain } = review;
  const { review: carried } = start;
  useEffect(() => {
    if (carried) void startAgain(carried, context(), connected);
    // Only once, for what this was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carried]);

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
  useEscape(steps.cards.length > 0 && !part, hideSteps);
  useEscape(fast !== null, speed.close);
  useEscape(check.note !== null, check.closeNote);
  useEscape(part !== null, help.close);

  /** Redoing a problem starts without the old solution in sight. Looking at it, or at its review, counts as help. */
  const redoing = row !== undefined && row.solved && !row.finished;
  const reviewOld = (a: Attempt) => {
    if (redoing) countHelp();
    setTab("review");
    setWalking(false);
    speed.close();
    check.closeNote();
    void review.start(a, context(), connected);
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
    else void store.saveDraft(slug, itsLang, text, Date.now()).then(() => load(itsLang, text, phone ? "code" : tab, reviewed?.attempt));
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
  const mine = reviewed && reviewed.attempt.lang === lang ? reviewed.attempt.code : null;
  const changes = reviewed?.review?.changes ?? [];
  const [found, setFound] = useState<{ changes: Change[]; code: string; standings: Standing[] | null }>({ changes: [], code: "", standings: null });
  if (reviewed?.review && (found.changes !== changes || found.code !== code)) {
    const all = mine === null ? null : standings(changes, mine, code);
    // With none of its lines here, the editor holds other code.
    setFound({ changes, code, standings: all?.every((s) => s.state === "lost") ? null : all });
  }
  const standing = reviewed?.review ? found.standings : null;
  const rewriting = review.rewriting && standing !== null && !fast && !walking;
  const reviewOpen = tab === "review" && !fast && !walking;
  const shownIn = (rewriting || reviewOpen) && standing ? reviewIn(standing[review.at], rewriting, code) : null;
  const stopRewriting = () => {
    review.setRewriting(false);
    review.setAt(-1);
    editor.current?.element()?.focus({ preventScroll: true });
  };
  useEscape(rewriting, stopRewriting);
  const rewrite = (at: number) => {
    help.close();
    speed.close();
    check.closeNote();
    review.setAt(at);
    review.setRewriting(true);
    if (phone) setTab("code");
  };
  /** The first change that is about these lines, or else the first that is left. */
  const changeAt = (from: number, to: number) => {
    const open = (standing ?? []).flatMap((s, i) => (s.state === "open" ? [{ i, edits: s.edits }] : []));
    return (open.find((s) => s.edits.some((e) => e.from <= to && e.to >= from)) ?? open[0])?.i ?? -1;
  };
  const partNow = part && whereNow(part, code);
  const [showFrom, showTo] = [shownIn?.main?.from ?? 0, shownIn?.main?.to ?? 0];
  useEffect(() => {
    if (showFrom) editor.current?.show(showFrom, showTo);
  }, [showFrom, showTo]);
  const busy = check.busy !== null;
  const rewriteCard = rewriting && standing && (
    <RewriteCard
      changes={changes}
      standings={standing}
      at={review.at}
      onAt={review.setAt}
      onUse={() => {
        const s = standing[review.at];
        if (s?.state !== "open") return;
        if (redoing) countHelp();
        editor.current?.apply(s.edits);
        const later = standing.findIndex((x, i) => i > review.at && x.state === "open");
        review.setAt(later < 0 ? changes.length : later);
      }}
      onRun={() => {
        stopRewriting();
        if (!busy) void run();
      }}
      onClose={stopRewriting}
    />
  );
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
        if (partNow) editor.current?.apply([{ ...partNow, code: better }]);
        help.close();
        editor.current?.element()?.focus({ preventScroll: true });
      }}
      onClose={() => {
        help.close();
        editor.current?.element()?.focus({ preventScroll: true });
      }}
    />
  ));
  /** The simpler lines, written in under the ones they would replace. */
  const simpler = partNow && part?.answer?.act === "simplify" && part.answer.value.code ? editView(code, { ...partNow, code: part.answer.value.code }) : null;
  const preview = simpler ?? (picking ? null : shownIn);
  const plain = shownIn || picking;
  const dress = useSame<Dress>({
    read: plain ? [] : all.filter((n) => !changed.includes(n) && written[n - 1].trim()),
    changed: marked && !plain ? changed : [],
    look: steps.look ?? (check.note?.kind === "failed" && !changedSince ? (reading.wrongIn(check.note.code)?.line ?? null) : null),
    focus: steps.focus,
    steps: simpler ? [] : (picking?.colors ?? shownIn?.colors ?? steps.colors),
    held: plain ? [] : steps.held,
    gone: preview?.gone ?? [],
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
      <div className={cx("grid h-full grid-rows-[minmax(0,1fr)] max-md:flex max-md:flex-col", walking ? "grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]" : tab === "review" ? "grid-cols-[minmax(340px,38%)_minmax(0,1fr)]" : "grid-cols-[minmax(310px,31%)_minmax(0,1fr)]")}>
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className={cx("flex min-h-0 flex-col border-r border-line max-md:border-r-0", walking && "hidden", tab !== "code" && "max-md:flex-1")}>
          <div className="flex h-12 shrink-0 items-center border-b border-line px-gutter">
            <TabList
              tabs={[
                { value: "problem", label: "Problem" },
                ...(phone ? [{ value: "code", label: "Code" }] : []),
                { value: "note", label: "Note" },
                { value: "tries", label: "Tries" },
                ...(reviewed ? [{ value: "review", label: "Review" }] : []),
              ]}
            />
          </div>
          <TabPanel value="problem" className="min-h-0 flex-1 overflow-auto px-gutter pt-4 pb-6 outline-none">
            <ProblemPane key={problem.source} problem={problem} result={check.result} changed={changedSince} context={context} onWatch={() => !check.passed && countHelp()} />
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
          {reviewed && (
            <TabPanel value="review" className="min-h-0 flex-1 overflow-auto px-gutter pt-5 pb-10 outline-none">
              <ReviewPane
                reviewed={reviewed}
                now={library?.now ?? 0}
                standings={standing}
                at={review.at}
                rewriting={rewriting}
                onAt={review.setAt}
                onRewrite={rewrite}
                onUse={useBetter}
                onAgain={() => reviewOld(reviewed.attempt)}
              />
            </TabPanel>
          )}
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
                  if (tab === "review") setTab("problem");
                  setAway(false);
                  setShown(true);
                  read();
                }}
              />
            )}
            walking={walking}
            onWalk={walk}
            steps={wanted && tab !== "review"}
            onSteps={ai && !walking ? (on) => {
              setAway(false);
              if (tab === "review") setTab("problem");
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
            note={notePlace(check.note, fast, blank && !walking)}
            dress={dress}
            cards={picking ? [picking.card] : rewriting ? [{ key: "rewrite", line: shownIn?.main?.from ?? 1, to: shownIn?.main?.to ?? 1, color: REVIEWED, float: true, loose: !shownIn?.main, node: rewriteCard }] : steps.cards}
            added={preview?.added ?? NONE}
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
              reviewing={tab === "review"}
              onReview={(a) => {
                if (phone) setTab("review");
                startReview(a);
              }}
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
              onRewrite={changeAt(menu.spot.picked.from, menu.spot.picked.to) >= 0 ? () => {
                editor.current?.settle();
                rewrite(changeAt(menu.spot.picked.from, menu.spot.picked.to));
              } : null}
              onAct={(act) => {
                review.setRewriting(false);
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

/** Where the review's lines are: lit up while you read about them, or with the change written in. */
function reviewIn(standing: Standing | undefined, rewriting: boolean, code: string) {
  const edits = standing?.state === "open" ? standing.edits : [];
  const colors: number[] = [];
  if (!rewriting) for (const e of edits) for (let n = e.from; n <= e.to; n++) colors[n] = REVIEWED;
  const views = rewriting ? edits.map((e) => editView(code, e)) : [];
  // The biggest one is what the change is mostly about.
  const main = edits.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0] ?? null;
  return { colors: Array.from(colors, (c) => c ?? 0), gone: views.flatMap((v) => v.gone), added: views.flatMap((v) => v.added).sort((a, b) => a.after - b.after), main };
}

/** Where the picked lines are now. Null once one of them was changed. */
function whereNow({ part }: PartState, code: string): { from: number; to: number } | null {
  return placeOf(part, movedLines(part.code, code));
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

const NONE: { after: number; code: string }[] = [];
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
