import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { TeachView } from "@/components/views/teach-view";

export const metadata: Metadata = { title: "Teach Studdy" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <TeachView />
    </Suspense>
  );
}
