import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { AddView } from "@/components/views/add-view";

export const metadata: Metadata = { title: "Add material" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AddView />
    </Suspense>
  );
}
