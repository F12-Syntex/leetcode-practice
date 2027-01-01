"use client";

import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactElement } from "react";

export const TipProvider = Tooltip.Provider;

/** A short label that shows after resting on something. */
export function Tip({ text, children }: { text: string; children: ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} delay={350} />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={8} className="z-50">
          <Tooltip.Popup className="max-w-[300px] rounded-[7px] bg-fg px-[9px] py-[5px] text-small font-medium text-bg transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0">
            {text}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
