"use client";

import { Switch as Base } from "@base-ui/react/switch";
import type { ComponentProps } from "react";

export const Switch = (props: Omit<ComponentProps<typeof Base.Root>, "className">) => (
  <Base.Root {...props} className="relative h-[22px] w-[38px] shrink-0 cursor-pointer rounded-full bg-edge transition-colors data-checked:bg-accent data-disabled:opacity-55">
    <Base.Thumb className="absolute top-0.5 left-0.5 size-[18px] rounded-full bg-white shadow-thumb transition-transform duration-200 ease-slide data-checked:translate-x-4" />
  </Base.Root>
);
