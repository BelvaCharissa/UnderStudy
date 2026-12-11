import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { PlanView } from "@/components/views/plan-view";

export const metadata: Metadata = { title: "Exam plan" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PlanView />
    </Suspense>
  );
}
