import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { HomeView } from "@/components/views/home-view";

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeView />
    </Suspense>
  );
}
