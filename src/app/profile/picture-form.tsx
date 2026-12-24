"use client";
import { startTransition, useActionState, useState } from "react";
import { compressImage } from "@/lib/compress";

/** Codeforces' "Change photo | Unset photo". A picture is saved as soon as it is chosen. */
export function PictureForm({ save, remove, has }: {
  save: (prev: string | null, form: FormData) => Promise<string | null>; remove: () => Promise<void>; has: boolean;
}) {
  const [error, run, pending] = useActionState(save, null);
  const [problem, setProblem] = useState<string | null>(null);

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file) return;
    const form = new FormData();
    try {
      form.set("picture", await compressImage(file, 800));
      setProblem(null);
    } catch {
      return setProblem("This picture could not be read. Try a JPEG or PNG.");
    } finally {
      input.value = ""; // so the same file can be chosen again
    }
    startTransition(() => run(form));
  }

  return (
    <div className="picture-form">
      <label className="text-action">{pending ? "Saving…" : has ? "Change photo" : "Upload photo"}
        <input type="file" accept="image/*" disabled={pending} onChange={(e) => void choose(e.currentTarget)} />
      </label>
      {has && <form action={remove}><button className="text-action">Unset photo</button></form>}
      {(problem ?? error) && <div className="flash err" role="alert">{problem ?? error}</div>}
    </div>
  );
}
