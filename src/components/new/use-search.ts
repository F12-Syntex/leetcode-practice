"use client";

import { useRef, useState } from "react";
import { practice } from "@/components/shell/app-state";
import { LeetCodeError } from "@/lib/leetcode/error";
import type { ProblemSummary } from "@/lib/types";

export interface Search {
  query: string;
  /** Null while LeetCode is answering. */
  found: ProblemSummary[] | null;
  error: string;
}

/** One search on LeetCode, sent only when asked for. */
export function useSearch() {
  const [search, setSearch] = useState<Search | null>(null);
  const latest = useRef(0);

  const ask = async (query: string) => {
    const id = ++latest.current;
    const settle = (found: ProblemSummary[], error = "") => id === latest.current && setSearch({ query, found, error });
    setSearch({ query, found: null, error: "" });
    try {
      settle((await practice.search(query)).problems);
    } catch (error) {
      settle([], error instanceof LeetCodeError ? error.message : "The search failed. Try again.");
    }
  };
  const clear = () => {
    latest.current++;
    setSearch(null);
  };
  return { search, ask, clear };
}
