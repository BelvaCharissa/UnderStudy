import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { OnboardingView } from "@/components/views/onboarding-view";

export const metadata: Metadata = { title: "Welcome" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <OnboardingView />
    </Suspense>
  );
}
