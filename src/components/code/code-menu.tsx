"use client";

import { Menu as Base } from "@base-ui/react/menu";
import { useMemo } from "react";
import { cx } from "@/components/ui/cx";
import { MenuAction, MenuGroup, MenuLine, POPUP } from "@/components/ui/menu";
import type { Act, Picked } from "./use-part";

export interface MenuSpot {
  x: number;
  y: number;
  picked: Picked;
}

interface Props {
  spot: MenuSpot;
  open: boolean;
  onClose: () => void;
  ai: boolean;
  /** The code can be run in the app. */
  runs: boolean;
  onAct: (act: Act) => void;
  /** Writes the review's version of these lines into the code. Null without a review. */
  onRewrite: (() => void) | null;
  onComment: () => void;
  onCut: () => void;
  onCopy: () => void;
  editor: () => HTMLElement | null;
}

export const linesOf = ({ from, to }: { from: number; to: number }) => (from === to ? `Line ${from}` : `Lines ${from} to ${to}`);

/** What can be done with the lines that are highlighted, where they were right-clicked. */
export function CodeMenu({ spot, open, onClose, ai, runs, onAct, onRewrite, onComment, onCut, onCopy, editor }: Props) {
  const { x, y, picked } = spot;
  const anchor = useMemo(() => ({ getBoundingClientRect: () => new DOMRect(x, y, 0, 0) }), [x, y]);
  return (
    <Base.Root open={open} onOpenChange={(on) => !on && onClose()} modal={false}>
      <Base.Portal>
        <Base.Positioner anchor={anchor} side="bottom" align="start" sideOffset={2} collisionPadding={8} className="z-70">
          <Base.Popup finalFocus={() => editor() ?? true} aria-label={linesOf(picked)} className={cx(POPUP, "max-h-(--available-height) min-w-[224px] origin-(--transform-origin) overflow-auto")}>
            {(ai || runs) && (
              <>
                <MenuGroup label={linesOf(picked)}>
                  {onRewrite && <MenuAction onClick={onRewrite}>Rewrite it</MenuAction>}
                  {ai && <MenuAction onClick={() => onAct("explain")}>Explain</MenuAction>}
                  {ai && <MenuAction onClick={() => onAct("simplify")}>Simplify</MenuAction>}
                  {runs && <MenuAction onClick={() => onAct("values")}>See the values</MenuAction>}
                  {ai && <MenuAction onClick={() => onAct("ask")}>Ask about it</MenuAction>}
                </MenuGroup>
                <MenuLine />
              </>
            )}
            <MenuAction keys={["Ctrl", "/"]} onClick={onComment}>Comment out</MenuAction>
            <MenuAction keys={["Ctrl", "X"]} onClick={onCut}>Cut</MenuAction>
            <MenuAction keys={["Ctrl", "C"]} onClick={onCopy}>Copy</MenuAction>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
