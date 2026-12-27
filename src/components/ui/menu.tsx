"use client";

import { Menu as Base } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { buttonClass } from "./button";
import { cx } from "./cx";
import { CaretDownIcon, CheckIcon } from "./icons";
import { Kbd } from "./kbd";

const ITEM = "flex h-8 items-center gap-[9px] rounded-[7px] pr-2.5 pl-[9px] whitespace-nowrap outline-none data-highlighted:bg-active";
export const POPUP =
  "rounded-pop bg-pop p-[5px] shadow-float outline-none transition-[opacity,scale] duration-150 ease-out-soft data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0";

interface MenuProps {
  label: ReactNode;
  /** Said by screen readers in place of the label. */
  name?: string;
  icon?: ReactNode;
  /** Draws the button in the accent colour, for a filter that is on. */
  on?: boolean;
  quiet?: boolean;
  align?: "start" | "end";
  onOpen?: () => void;
  /** Where the focus goes once it closes. True is the button. */
  focusAfter?: () => HTMLElement | boolean;
  children: ReactNode;
}

/** A button that opens a menu. */
export function Menu({ label, name, icon, on, quiet, align = "end", onOpen, focusAfter, children }: MenuProps) {
  return (
    <Base.Root modal={false} onOpenChange={(open) => open && onOpen?.()}>
      <Base.Trigger aria-label={name} className={buttonClass(quiet ? "quiet" : "plain", "md", cx(on && "text-accent shadow-[inset_0_0_0_1px_var(--app-accent)]"))}>
        {icon}
        {label}
        <CaretDownIcon size={12} className={on ? "" : "text-mute"} />
      </Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={6} align={align} collisionPadding={8} className="z-40">
          <Base.Popup finalFocus={focusAfter} className={cx(POPUP, "max-h-(--available-height) min-w-[max(190px,var(--anchor-width))] origin-(--transform-origin) overflow-auto")}>
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

interface Choice {
  value: string;
  label: string;
  count?: number;
}

/** One choice out of several. */
export function MenuChoices({ value, onChange, choices }: { value: string; onChange: (v: string) => void; choices: Choice[] }) {
  return (
    <Base.RadioGroup value={value} onValueChange={onChange}>
      {choices.map((c) => (
        <Base.RadioItem key={c.value} value={c.value} closeOnClick className={ITEM}>
          <span className="w-3.5 text-accent">
            <Base.RadioItemIndicator render={<CheckIcon size={14} weight="bold" />} />
          </span>
          <span className="truncate">{c.label}</span>
          {c.count !== undefined && <span className="ml-auto pl-5 text-mute tabular-nums">{c.count}</span>}
        </Base.RadioItem>
      ))}
    </Base.RadioGroup>
  );
}

export function MenuCheck({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <Base.CheckboxItem checked={checked} onCheckedChange={onChange} className={ITEM}>
      <span className={cx("grid size-[17px] place-items-center rounded-[5px]", checked ? "bg-accent text-on-accent" : "shadow-[inset_0_0_0_1.5px_var(--app-edge)]")}>
        {checked && <CheckIcon size={11} weight="bold" />}
      </span>
      {children}
    </Base.CheckboxItem>
  );
}

/** Something the menu does. `keys` shows the shortcut for it. */
export function MenuAction({ onClick, keys, children }: { onClick: () => void; keys?: string[]; children: ReactNode }) {
  return (
    <Base.Item onClick={onClick} className={ITEM}>
      {children}
      {keys && (
        <span className="ml-auto flex gap-0.5 pl-5">
          {keys.map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </span>
      )}
    </Base.Item>
  );
}

export function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Base.Group>
      <Base.GroupLabel className="flex h-7 items-center px-[9px] text-small text-mute">{label}</Base.GroupLabel>
      {children}
    </Base.Group>
  );
}

export const MenuLine = () => <Base.Separator className="mx-[9px] my-[5px] h-px bg-line" />;
