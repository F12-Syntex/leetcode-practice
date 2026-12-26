import type { Metadata } from "next";
import { Suspense } from "react";
import { CodeScreen } from "@/components/code/code-screen";
import { CodeSkeleton } from "@/components/code/code-skeleton";
import { Screen } from "@/components/shell/screen";

export const metadata: Metadata = { title: "Code" };

export default function Page({ params }: PageProps<"/problems/[slug]">) {
  return (
    <Suspense
      fallback={
        <Screen bar={<span className="flex-1" />}>
          <CodeSkeleton />
        </Screen>
      }
    >
      {params.then(({ slug }) => (
        <CodeScreen key={slug} slug={slug} />
      ))}
    </Suspense>
  );
}
