import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { MaterialView } from "@/components/views/material-view";

export const metadata: Metadata = { title: "Material" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MaterialView />
    </Suspense>
  );
}
