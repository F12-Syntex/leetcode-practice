"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cx } from "@/components/ui/cx";
import { Button, IconButton } from "@/components/ui/button";
import { CheckIcon, CopyIcon, ListNumbersIcon, MagnifyingGlassIcon, PresentationIcon, TextAaIcon } from "@/components/ui/icons";
import { Menu, MenuAction, MenuCheck, MenuChoices, MenuGroup, MenuLine } from "@/components/ui/menu";
import type { EditorHandle, EditorPrefs } from "./editor";
import { canTidy } from "./languages";

const SIZES = [
  { value: "12.5", label: "Small" },
  { value: "14", label: "Medium" },
  { value: "16", label: "Large" },
  { value: "18", label: "Extra large" },
];

interface Props {
  editor: RefObject<EditorHandle | null>;
  lang: string;
  languages: { value: string; label: string }[];
  prefs: EditorPrefs;
  onLanguage: (lang: string) => void;
  onPrefs: (p: EditorPrefs) => void;
  /** What the AI has read of the code. */
  state: ReactNode;
  walking: boolean;
  onWalk: () => void;
  steps: boolean;
  /** Null when there are no steps to show or hide. */
  onSteps: ((shown: boolean) => void) | null;
  onStartOver: () => void;
}

/** The row above the code: its language, help with it, and tools for it. */
export function EditorBar({ editor, lang, languages, prefs, onLanguage, onPrefs, state, walking, onWalk, steps, onSteps, onStartOver }: Props) {
  const langName = languages.find((l) => l.value === lang)?.label ?? lang;
  /** After a command the cursor belongs in the code again, not on the menu button. */
  const acted = useRef(false);
  const act = (command: () => void) => () => {
    acted.current = true;
    command();
  };
  const focusAfter = () => {
    const el = acted.current ? editor.current?.element() : null;
    acted.current = false;
    return el ?? true;
  };

  /** Find is in the same corner, so only one of them is open. */
  const closeFind = () => editor.current?.closeFind();

  return (
    <div className="@container flex items-center gap-0.5 border-b border-line px-1">
      {languages.length > 1 ? (
        <Menu quiet align="start" onOpen={closeFind} label={<span className="text-fg">{langName}</span>} name={`Language: ${langName}`}>
          <MenuChoices value={lang} onChange={onLanguage} choices={languages} />
        </Menu>
      ) : (
        <span className="px-3 font-medium">{langName}</span>
      )}
      <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-line" />
      <div className="flex min-w-0 flex-1 items-center gap-2 px-1.5">{state}</div>
      <Button onClick={onWalk} aria-pressed={walking} className={cx("mr-1", walking && "bg-mark text-mark-ink shadow-none hover:bg-mark")}>
        <PresentationIcon size={16} />
        <span className="@max-xl:sr-only">Walk me through it</span>
      </Button>
      {onSteps && (
        <Button onClick={() => onSteps(!steps)} aria-pressed={steps} title={steps ? "Hide the steps" : "Show the steps"} look="quiet" className={cx("mr-1", steps && "bg-active text-fg")}>
          <ListNumbersIcon size={16} />
          <span className="@max-3xl:sr-only">Steps</span>
        </Button>
      )}
      {/* On a phone the room goes to what the AI has read. */}
      <div className="flex gap-0.5 @max-md:hidden">
        <IconButton label="Find in your code (Ctrl F)" onClick={() => editor.current?.find()}>
          <MagnifyingGlassIcon size={16} />
        </IconButton>
        <CopyButton text={() => editor.current?.text() ?? ""} />
      </div>
      <Menu quiet onOpen={closeFind} label={<TextAaIcon size={16} />} name="Editor options" focusAfter={focusAfter}>
        <MenuGroup label="Text size">
          <MenuChoices value={String(prefs.size)} onChange={(v) => onPrefs({ ...prefs, size: Number(v) })} choices={SIZES} />
        </MenuGroup>
        <MenuLine />
        <MenuCheck checked={prefs.wrap} onChange={(wrap) => onPrefs({ ...prefs, wrap })}>
          Wrap long lines
        </MenuCheck>
        <MenuLine />
        <MenuAction keys={["Ctrl", "/"]} onClick={act(() => editor.current?.comment())}>Comment out</MenuAction>
        {canTidy(lang) && <MenuAction keys={["Alt", "Shift", "F"]} onClick={act(() => editor.current?.tidy())}>Fix the indents</MenuAction>}
        <MenuAction onClick={act(onStartOver)}>Go back to the starting code</MenuAction>
      </Menu>
    </div>
  );
}

function CopyButton({ text }: { text: () => string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton label={copied ? "Copied" : "Copy your code"} onClick={() => void navigator.clipboard.writeText(text()).then(() => setCopied(true), () => {})}>
      {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
    </IconButton>
  );
}
