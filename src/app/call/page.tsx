import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { CallView } from "@/components/views/call-view";

export const metadata: Metadata = { title: "Studdy calls" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <CallView />
    </Suspense>
  );
}
