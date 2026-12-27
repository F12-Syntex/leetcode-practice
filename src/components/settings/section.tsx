import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";

/** One subject: what it is on the left, what you can do about it on the right. */
export function Section({ title, about, children }: { title: string; about: ReactNode; children?: ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,5fr)_minmax(0,8fr)] gap-x-12 gap-y-4 border-t border-line py-7 first:border-t-0 max-lg:grid-cols-[minmax(0,1fr)]">
      <div>
        <h2 className="text-title font-semibold">{title}</h2>
        <p className="mt-1.5 max-w-[60ch] leading-[1.55] text-mute">{about}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export const Code = ({ block, children }: { block?: boolean; children: ReactNode }) => (
  <code className={cx("rounded-[5px] bg-track px-1.5 py-0.5 font-mono text-small wrap-anywhere select-all", block && "mt-1.5 block w-fit rounded-control px-3 py-2")}>{children}</code>
);
