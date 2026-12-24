import { redirect } from "next/navigation";

/** Stats are part of the profile now. Old links such as /stats#club still land on their suit. */
export default function Stats() {
  redirect("/profile");
}
