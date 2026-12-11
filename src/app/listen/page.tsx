import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { ListenView } from "@/components/views/listen-view";

export const metadata: Metadata = { title: "Listen" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ListenView />
    </Suspense>
  );
}
