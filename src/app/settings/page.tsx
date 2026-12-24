import type { Metadata } from "next";
import { ThemePicker } from "@/components/theme";

export const metadata: Metadata = { title: "Settings" };

export default function Settings() {
  return (
    <>
      <h1>Settings</h1>
      <h2>Theme</h2>
      <ThemePicker />
    </>
  );
}
