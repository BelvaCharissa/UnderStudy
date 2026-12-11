import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/shell";
import { LoginView } from "@/components/views/login-view";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <LoginView />
    </Suspense>
  );
}
