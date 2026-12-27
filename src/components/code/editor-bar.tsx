"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { IconButton } from "@/components/ui/button";
import { CheckIcon, CopyIcon, CursorTextIcon, MagnifyingGlassIcon, QuestionIcon, TextAaIcon, TimerIcon } from "@/components/ui/icons";
import { Menu, MenuAction, MenuCheck, MenuChoices, MenuGroup, MenuLine } from "@/components/ui/menu";
import type { HelpKind } from "@/lib/ai/help";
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
  line: number;
  prefs: EditorPrefs;
  onLanguage: (lang: string) => void;
  onPrefs: (p: EditorPrefs) => void;
  onAsk: (kind: HelpKind) => void;
  onStartOver: () => void;
}

/** The row above the code: its language, help with it, and tools for it. */
export function EditorBar({ editor, lang, languages, line, prefs, onLanguage, onPrefs, onAsk, onStartOver }: Props) {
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

  return (
    <div className="flex items-center gap-0.5 border-b border-line px-2.5">
      {languages.length > 1 ? (
        <Menu quiet align="start" label={<span className="text-fg">{langName}</span>} name={`Language: ${langName}`}>
          <MenuChoices value={lang} onChange={onLanguage} choices={languages} />
        </Menu>
      ) : (
        <span className="px-3 font-medium">{langName}</span>
      )}
      <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-line" />
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
        <HelpButton icon={<QuestionIcon size={16} />} onClick={() => onAsk("hint")}>Hint</HelpButton>
        <HelpButton icon={<CursorTextIcon size={16} />} onClick={() => onAsk("line")}>Explain line {line}</HelpButton>
        <HelpButton icon={<TimerIcon size={16} />} onClick={() => onAsk("cost")}>How fast is this?</HelpButton>
      </div>
      <IconButton label="Find in your code (Ctrl F)" onClick={() => editor.current?.find()}>
        <MagnifyingGlassIcon size={16} />
      </IconButton>
      <CopyButton text={() => editor.current?.text() ?? ""} />
      <Menu quiet label={<TextAaIcon size={18} />} name="Editor options" focusAfter={focusAfter}>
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

function HelpButton({ icon, children, onClick }: { icon: ReactNode; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 shrink-0 items-center gap-[7px] rounded-lg px-2.5 font-medium whitespace-nowrap text-mute tabular-nums transition-colors hover:bg-hover hover:text-fg focus-visible:-outline-offset-2"
    >
      {icon}
      <span>{children}</span>
    </button>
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
