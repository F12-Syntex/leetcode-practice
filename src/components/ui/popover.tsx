"use client";

import { Popover as Base } from "@base-ui/react/popover";
import type { ReactNode } from "react";
import { buttonClass } from "./button";
import { cx } from "./cx";
import { POPUP } from "./menu";

interface PopoverProps {
  /** On the button, and what a screen reader calls the panel. */
  label: string;
  primary?: boolean;
  quiet?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/** A button that opens a small panel beside it. */
export function Popover({ label, primary, quiet, open, onOpenChange, children }: PopoverProps) {
  return (
    <Base.Root open={open} onOpenChange={onOpenChange}>
      <Base.Trigger className={buttonClass(primary ? "primary" : quiet ? "quiet" : "plain")}>{label}</Base.Trigger>
      <Base.Portal>
        <Base.Positioner sideOffset={6} align="start" collisionPadding={12} className="z-40">
          <Base.Popup aria-label={label} className={cx(POPUP, "max-h-(--available-height) w-[min(440px,calc(100vw-24px))] origin-(--transform-origin) overflow-auto p-4!")}>
            {children}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
