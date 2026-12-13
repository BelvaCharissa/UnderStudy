import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { TwistView } from "@/components/views/twist-view";

export const metadata: Metadata = { title: "Twist test" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <TwistView />
    </Suspense>
  );
}
