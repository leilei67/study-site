import type { Metadata } from "next";
import { ThemePicker } from "@/components/theme";
import { ViewPicker } from "@/components/view";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <>
      <h1>Settings</h1>
      <h2>View</h2>
      <ViewPicker />
      <h2>Theme</h2>
      <ThemePicker />
    </>
  );
}
