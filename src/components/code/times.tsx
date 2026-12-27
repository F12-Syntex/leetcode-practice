"use client";

/** Goes back and forth through something that happens many times. */
export function Times({ label, at, of, onChange }: { label: string; at: number; of: number; onChange: (at: number) => void }) {
  return (
    <label className="flex max-w-[320px] items-center gap-3 text-small text-mute">
      <span className="shrink-0 tabular-nums">
        {label} {at + 1} of {of}
      </span>
      <input type="range" min={0} max={of - 1} value={at} onChange={(e) => onChange(Number(e.target.value))} className="slider min-w-16 flex-1" />
    </label>
  );
}
