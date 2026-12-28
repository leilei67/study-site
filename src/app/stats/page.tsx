import { redirect } from "next/navigation";

/** Stats are a tab of the profile now. Old links such as /stats#club still land on their suit. */
export default function Stats() {
  redirect("/profile/points");
}
