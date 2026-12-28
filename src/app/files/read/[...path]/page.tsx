import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { splitName } from "@/lib/ai-log";
import { libraryFile } from "@/lib/library";
import { requireUser } from "@/lib/session";
import { FileFrame } from "./frame";

const fileOf = async ({ params }: PageProps<"/files/read/[...path]">) => (await params).path.map(decodeURIComponent).join("/");

export async function generateMetadata(props: PageProps<"/files/read/[...path]">): Promise<Metadata> {
  const { title, role } = splitName((await fileOf(props)).split("/").at(-1)!);
  return { title: `${title} · ${role}` };
}

/**
 * A file of the study folder in the browser's own viewer, over the whole window. It looks the same as the file by itself,
 * but a page of the site can tell when I leave it, which a PDF cannot (components/study-timer.tsx).
 */
export default async function ReadPage(props: PageProps<"/files/read/[...path]">) {
  await requireUser();
  const file = await fileOf(props);
  if (!libraryFile(file)) notFound();
  return <FileFrame src={`/files/open/${file.split("/").map(encodeURIComponent).join("/")}`} title={file.split("/").at(-1)!} />;
}
