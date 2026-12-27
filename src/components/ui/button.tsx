import type { ComponentProps } from "react";
import { cx } from "./cx";

type Look = "plain" | "primary" | "quiet";
type Size = "md" | "sm" | "lg";

const LOOKS: Record<Look, string> = {
  plain: "bg-control shadow-control hover:bg-hover aria-expanded:bg-hover",
  primary: "bg-accent text-on-accent hover:bg-accent-press",
  quiet: "text-mute hover:bg-active hover:text-fg",
};
const SIZES: Record<Size, string> = {
  sm: "h-7 rounded-full px-2.5",
  md: "h-control rounded-control px-3",
  lg: "h-[38px] rounded-control px-4",
};

/** The classes on their own, for links and menu triggers that should look like a button. */
export const buttonClass = (look: Look = "plain", size: Size = "md", more?: string) =>
  cx(
    "inline-flex shrink-0 items-center justify-center gap-[7px] font-medium whitespace-nowrap select-none",
    "transition-[background-color,box-shadow,scale] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55",
    LOOKS[look], SIZES[size], more,
  );

export function Button({ look, size, className, type = "button", ...props }: ComponentProps<"button"> & { look?: Look; size?: Size }) {
  return <button type={type} className={buttonClass(look, size, className)} {...props} />;
}

export const iconButtonClass = (more?: string) =>
  cx("grid size-8 shrink-0 place-items-center rounded-full text-mute transition-colors hover:bg-active hover:text-fg disabled:pointer-events-none disabled:opacity-35", more);

/** A square button that holds one icon. `label` is what a screen reader says. */
export function IconButton({ label, className, type = "button", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={iconButtonClass(className)}
      {...props}
    />
  );
}
