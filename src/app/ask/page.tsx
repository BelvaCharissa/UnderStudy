import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { AskView } from "@/components/views/ask-view";

export const metadata: Metadata = { title: "Ask about your material" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AskView />
    </Suspense>
  );
}
