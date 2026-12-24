import type { Metadata } from "next";
import { NewHandout } from "@/components/handout";
import { handoutJobs } from "@/lib/context";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "New handout" };

export default async function NewHandoutPage() {
  await requireUser();
  return (
    <>
      <h1>New handout</h1>
      <NewHandout {...handoutJobs()} />
    </>
  );
}
