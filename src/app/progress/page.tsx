import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { ProgressView } from "@/components/views/progress-view";

export const metadata: Metadata = { title: "Progress" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProgressView />
    </Suspense>
  );
}
