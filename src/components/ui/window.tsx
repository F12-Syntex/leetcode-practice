"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { ReactNode, RefObject } from "react";
import { XIcon } from "./icons";
import { IconButton } from "./button";

interface WindowProps {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Fills the bar at the top. The title is shown when this is left out. */
  bar?: ReactNode;
  focus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/** The app's only modal. Its size never depends on what is inside: the body scrolls instead. */
export function Window({ title, open, onOpenChange, bar, focus, children }: WindowProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-30 bg-shade backdrop-blur-[3px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          initialFocus={focus}
          className="fixed top-1/2 left-1/2 z-30 grid h-[min(540px,calc(100dvh-24px))] w-[min(780px,calc(100vw-24px))] -translate-1/2 grid-rows-[56px_minmax(0,1fr)] overflow-hidden rounded-window bg-pop shadow-float outline-none transition-[opacity,scale] duration-150 ease-out-soft data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0"
        >
          <header className="flex items-center gap-3 border-b border-line pr-3 pl-5">
            <Dialog.Title className={bar ? "sr-only" : "flex-1 text-title font-semibold"}>{title}</Dialog.Title>
            {bar}
            <Dialog.Close render={<IconButton label="Close" />}>
              <XIcon size={16} />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
