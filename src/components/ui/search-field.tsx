"use client";

import { useEffect, useRef } from "react";
import { cx } from "./cx";
import { MagnifyingGlassIcon, XIcon } from "./icons";
import { Kbd } from "./kbd";

export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable);

/** Search with a "/" shortcut. */
export function SearchField({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || isTyping(e.target) || document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={cx("group flex h-control min-w-0 items-center gap-2 rounded-control bg-control pr-[7px] pl-[11px] text-mute shadow-control transition-shadow focus-within:shadow-focus", className)}>
      <MagnifyingGlassIcon size={16} className="shrink-0" />
      <input
        ref={input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && (value ? onChange("") : e.currentTarget.blur())}
        placeholder={label}
        aria-label={label}
        className="h-full min-w-0 flex-1 bg-transparent text-fg outline-none"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          className="grid size-[22px] place-items-center rounded-md hover:bg-active hover:text-fg"
        >
          <XIcon size={14} />
        </button>
      ) : (
        <span className="group-focus-within:hidden max-md:hidden">
          <Kbd>/</Kbd>
        </span>
      )}
    </div>
  );
}
