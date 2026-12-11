import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { PracticeView } from "@/components/views/practice-view";

export const metadata: Metadata = { title: "Practice" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PracticeView />
    </Suspense>
  );
}
