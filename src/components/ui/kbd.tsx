import type { ReactNode } from "react";

export const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-[5px] bg-track px-[5px] font-sans text-tiny leading-none font-medium text-mute">
    {children}
  </kbd>
);
