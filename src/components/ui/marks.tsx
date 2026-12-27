import type { Attempt } from "@/lib/types";
import { cx } from "./cx";
import { CheckIcon, XIcon } from "./icons";
import { Tip } from "./tip";

const MOST = 8;
const WORDS = { accepted: "Passed", failed: "Failed", judging: "Waiting for LeetCode", unchecked: "Not checked" };

/** One bar per try: solid when it passed, an outline when it didn't. */
export function Marks({ attempts }: { attempts: Attempt[] }) {
  if (!attempts.length) return <span className="text-mute">0</span>;
  const shown = attempts.slice(-MOST);
  return (
    <Tip text={shown.map((a) => WORDS[a.status]).join(", ")}>
      <span className="inline-flex h-[22px] items-center gap-[3px]">
        {shown.map((a) => (
          <i
            key={a.id}
            className={cx(
              "h-3.5 w-[5px] rounded-[3px]",
              a.status === "accepted" && "bg-ok",
              a.status === "failed" && "shadow-[inset_0_0_0_1.5px_var(--app-bad)]",
              (a.status === "judging" || a.status === "unchecked") && "bg-warn-mark",
            )}
          />
        ))}
        <span className="ml-1.5 text-[13px] text-mute tabular-nums">{attempts.length}</span>
      </span>
    </Tip>
  );
}

/** A tick or a cross in a small circle. */
export function Dot({ ok }: { ok: boolean }) {
  return (
    <span className={cx("grid size-[18px] shrink-0 place-items-center rounded-full", ok ? "bg-ok-tint text-ok" : "bg-bad-tint text-bad")}>
      {ok ? <CheckIcon size={11} weight="bold" aria-label="Passed" /> : <XIcon size={11} weight="bold" aria-label="Failed" />}
    </span>
  );
}
