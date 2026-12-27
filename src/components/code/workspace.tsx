"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { practice, SETTINGS, store, useApp } from "@/components/shell/app-state";
import { BarTitle, Screen } from "@/components/shell/screen";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CursorTextIcon, PlayIcon, QuestionIcon, TimerIcon } from "@/components/ui/icons";
import { Kbd } from "@/components/ui/kbd";
import { Menu, MenuChoices } from "@/components/ui/menu";
import { TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { usePhone } from "@/components/ui/use-media";
import type { CodeContext, HelpKind } from "@/lib/ai/help";
import { clock, minutes } from "@/lib/format";
import { htmlToText } from "@/lib/html";
import { topicOf } from "@/lib/library";
import { TARGET_MINUTES } from "@/lib/schedule";
import type { Attempt, Problem } from "@/lib/types";
import { codeFor } from "./code-screen";
import { Editor, type EditorHandle } from "./editor";
import { EditorNote, notePlace } from "./editor-note";
import { NotePane } from "./note-pane";
import { ProblemPane } from "./problem-pane";
import { TriesPane } from "./tries-pane";
import { useActiveTime } from "./use-active-time";
import { useCheck, type Check } from "./use-check";
import { useHelp } from "./use-help";

const TABS = ["problem", "note", "tries"] as const;
type Tab = (typeof TABS)[number] | "code";

export function Workspace({ problem, start }: { problem: Problem; start: { lang: string; code: string } }) {
  const { slug } = problem;
  const router = useRouter();
  const { library, status, show, open } = useApp();
  const phone = usePhone();
  const asked = useSearchParams().get("tab");
  const [chosen, setTab] = useState<Tab>(() => TABS.find((t) => t === asked) ?? "problem");
  const tab = chosen === "code" && !phone ? "problem" : chosen;

  const editor = useRef<EditorHandle>(null);
  const [{ lang, code: initial, version }, setLoaded] = useState({ ...start, version: 0 });
  const [line, setLine] = useState(1);
  const time = useActiveTime(slug);
  const check = useCheck(problem);
  const help = useHelp(slug);

  const row = library?.bySlug.get(slug);
  const connected = status?.leetcode === "ready";
  const target = row?.took ?? TARGET_MINUTES[problem.difficulty];
  const languages = problem.snippets.map((s) => ({ value: s.langSlug, label: s.lang }));
  const langName = languages.find((l) => l.value === lang)?.label ?? lang;

  const context = useCallback(
    (): CodeContext => ({
      title: problem.title,
      difficulty: problem.difficulty,
      topic: topicOf(problem),
      text: htmlToText(problem.content),
      lang: langName,
      code: editor.current?.text() ?? "",
      verdict: check.verdict(),
    }),
    [problem, langName, check],
  );

  const load = async (next: string, code?: string) => {
    help.close();
    check.clear();
    setLine(1);
    setLoaded({ lang: next, code: code ?? (await codeFor(problem, next)), version: version + 1 });
    void store.updateSession(slug, () => ({ lang: next }));
    void store.saveSetting(SETTINGS.lang, next);
  };

  const run = async () => {
    help.close();
    await check.run(lang, editor.current!.text(), connected);
    if (!phone) setTab("problem");
  };

  const submit = async () => {
    help.close();
    const code = editor.current!.text();
    await time.save();
    const solved = await check.submit({ lang, code, durationS: Math.round(time.read() / 1000), context, ai: status?.ai ?? false, connected });
    if (solved) await time.reset();
  };

  const ask = (kind: HelpKind) => {
    check.closeNote();
    void help.ask(kind, line, context());
  };

  /** Puts the code of an old try in the editor. Undo brings back what was there. */
  const reuse = (a: Attempt) => {
    if (phone) setTab("code");
    if (a.lang === lang) editor.current?.replaceAll(a.code);
    else void store.saveDraft(slug, a.lang, a.code, Date.now()).then(() => load(a.lang, a.code));
  };

  const remove = async () => {
    await store.removeProblem(slug);
    router.push("/");
  };

  const next = library?.next && library.next.slug !== slug ? library.next : null;
  const showFix = () => {
    const found = check.note;
    if (found?.kind !== "failed" || !found.bug || !editor.current) return;
    const { fix } = found.bug;
    const before = editor.current.text();
    const stale = before !== found.code;
    if (!stale) editor.current.replaceLines(fix.from, fix.to, fix.code);
    check.showFix(before, stale);
    void store.updateSession(slug, () => ({ usedHelp: true }));
  };
  const closeNote = () => {
    help.close();
    check.closeNote();
  };
  const keepInNote = async (text: string) => {
    const old = await store.note(slug);
    await store.saveNote(slug, old ? `${old}\n\n${text}` : text, Date.now());
    setTab("note");
    closeNote();
  };
  const undoFix = (before: string) => {
    editor.current?.replaceAll(before);
    check.closeNote();
  };
  const busy = check.busy !== null;
  return (
    <Screen
      bar={
        <>
          <BarTitle>{problem.title}</BarTitle>
          <Chip check={check} onClick={() => setTab("problem")} />
          <span className="flex-1" />
          <span className="mr-2 whitespace-nowrap text-mute tabular-nums max-md:hidden" title="Counts only while you're here">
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
      <div className="grid h-full grid-cols-[minmax(310px,31%)_minmax(0,1fr)] max-md:flex max-md:flex-col">
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className={cx("flex min-h-0 flex-col border-r border-line max-md:border-r-0", tab !== "code" && "max-md:flex-1")}>
          <div className="flex h-[50px] shrink-0 items-center border-b border-line px-3.5">
            <TabList
              tabs={[
                { value: "problem", label: "Problem" },
                ...(phone ? [{ value: "code", label: "Code" }] : []),
                { value: "note", label: "Note" },
                { value: "tries", label: "Tries" },
              ]}
            />
          </div>
          <TabPanel value="problem" className="min-h-0 flex-1 overflow-auto px-[18px] pt-4 pb-[110px] outline-none">
            <ProblemPane problem={problem} result={check.result} context={context} />
          </TabPanel>
          <TabPanel value="note" className="flex min-h-0 flex-1 flex-col px-[18px] pt-4 pb-[110px] outline-none">
            <NotePane slug={slug} title={problem.title} />
          </TabPanel>
          <TabPanel value="tries" className="min-h-0 flex-1 overflow-auto px-[18px] pt-4 pb-[110px] outline-none">
            <TriesPane attempts={row?.attempts ?? []} connected={connected} onUse={reuse} onSend={(id) => practice.send(id)} onRemove={remove} />
          </TabPanel>
        </Tabs>

        <section aria-label="Code" className={cx("grid min-h-0 min-w-0 grid-rows-[50px_minmax(0,1fr)]", tab === "code" ? "max-md:flex-1" : "max-md:hidden")}>
          <div className="flex items-center gap-0.5 overflow-x-auto border-b border-line px-2.5">
            <HelpButton icon={<QuestionIcon size={16} />} onClick={() => ask("hint")}>Hint</HelpButton>
            <HelpButton icon={<CursorTextIcon size={16} />} onClick={() => ask("line")}>Explain line {line}</HelpButton>
            <HelpButton icon={<TimerIcon size={16} />} onClick={() => ask("cost")}>How fast is this?</HelpButton>
            <span className="flex-1" />
            {languages.length > 1 && (
              <Menu quiet label={langName} name={`Language: ${langName}`}>
                <MenuChoices value={lang} onChange={(l) => void load(l)} choices={languages} />
              </Menu>
            )}
          </div>
          <Editor
            key={version}
            ref={editor}
            initial={initial}
            lang={lang}
            note={notePlace(check.note, help.answer)}
            onChange={(code) => void store.saveDraft(slug, lang, code, Date.now())}
            onLine={setLine}
            onRun={() => !busy && void run()}
            onSubmit={() => !busy && void submit()}
          >
            <EditorNote
              check={check.note}
              answer={help.answer}
              ai={status?.ai ?? false}
              dueIn={row?.dueIn ?? null}
              next={next}
              onShowFix={showFix}
              onUndoFix={undoFix}
              onAsk={ask}
              onKeep={keepInNote}
              onNext={() => next && open(next.slug)}
              onSetup={() => show("settings")}
              onClose={closeNote}
            />
          </Editor>
        </section>
      </div>
    </Screen>
  );
}

function HelpButton({ icon, children, onClick }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-8 shrink-0 items-center gap-[7px] rounded-lg px-2.5 font-medium whitespace-nowrap text-mute transition-colors hover:bg-hover hover:text-fg">
      {icon}
      <span>{children}</span>
    </button>
  );
}

/** What the last Run or Submit said, beside the title. */
function Chip({ check, onClick }: { check: Check; onClick: () => void }) {
  const { text, tone } = check.summary();
  return (
    <span role="status" className="min-w-0">
      {text && (
        <button
          type="button"
          onClick={onClick}
          className={cx(
            "block h-6 max-w-full truncate rounded-[7px] px-[9px] leading-6 font-medium",
            tone === "ok" ? "bg-ok-tint text-ok" : tone === "bad" ? "bg-bad-tint text-bad" : "bg-track text-mute",
          )}
        >
          {text}
        </button>
      )}
    </span>
  );
}

