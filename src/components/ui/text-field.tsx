import type { ComponentProps } from "react";
import { cx } from "./cx";

/** A one-line field. */
export const TextField = ({ className, ...props }: ComponentProps<"input">) => (
  <input className={cx("h-control min-w-0 rounded-control bg-control px-3 shadow-control transition-shadow outline-none focus:shadow-focus disabled:opacity-55", className)} {...props} />
);
