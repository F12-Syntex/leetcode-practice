"use client";

import type { ComponentProps, ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { IconButton } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { XIcon } from "@/components/ui/icons";

interface NoteBoxProps {
  title: string;
  onClose: () => void;
  tone?: "plain" | "bad" | "warn" | "good";
  children?: ReactNode;
  actions?: ReactNode;
}

const TONES = { plain: "bg-note", bad: "bg-bad-tint", warn: "bg-warn-tint", good: "bg-ok-tint" };
const INK = { plain: "", bad: "text-bad", warn: "text-warn", good: "text-ok" };

/** Help that opens between two lines of code, or between two parts of the problem. */
export const NoteBox = ({ title, onClose, tone = "plain", children, actions }: NoteBoxProps) => (
  <section aria-label={title} className={cx("my-[5px] mr-4 ml-0.5 max-w-[760px] rounded-[10px] px-[15px] pt-2 pb-3 font-sans shadow-[inset_0_0_0_1px_color-mix(in_srgb,currentColor_16%,transparent)] text-body leading-[1.55] whitespace-normal", TONES[tone])}>
    <div className="flex items-start justify-between gap-4">
      <h3 className={cx("pt-[3px] font-semibold", INK[tone])}>{title}</h3>
      <CloseButton onClick={onClose} className="-mr-2" />
    </div>
    <div aria-live="polite">{children}</div>
    {actions && <div className="mt-2.5 flex flex-wrap gap-1.5">{actions}</div>}
  </section>
);

/** On everything that opens on this page. Esc does the same. */
export const CloseButton = ({ what = "", className, onClick }: { what?: string; className?: string; onClick: () => void }) => (
  <IconButton label={`Close${what && ` ${what}`} (Esc)`} onClick={onClick} className={cx("size-7", className)}>
    <XIcon size={15} />
  </IconButton>
);

export const NoteAction = ({ quiet, className, ...props }: ComponentProps<"button"> & { quiet?: boolean }) => (
  <button
    type="button"
    className={cx("h-7 rounded-full px-2.5 font-medium disabled:opacity-60", quiet ? "text-mute hover:text-fg" : "bg-control shadow-control hover:bg-hover", className)}
    {...props}
  />
);

/** What the AI wrote. Raw HTML in it is dropped, and links and pictures are left out. */
export const Written = ({ text }: { text: string }) => (
  <div className="prose-app">
    <ReactMarkdown disallowedElements={["img", "a"]} unwrapDisallowed>
      {text}
    </ReactMarkdown>
  </div>
);

export const Thinking = ({ label }: { label: string }) => <p className="animate-pulse text-mute">{label}</p>;
