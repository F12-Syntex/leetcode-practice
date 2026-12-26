"use client";

import { useSyncExternalStore } from "react";

const PHONE = "(max-width: 767px)";

const subscribe = (onChange: () => void) => {
  const media = matchMedia(PHONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** True on a narrow window. Matches the `max-md:` classes. */
export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(PHONE).matches, () => false);
