import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getUnit, pdfPath } from "@/lib/content";
import { requireUser } from "@/lib/session";
import { PdfViewer } from "./viewer";

export async function generateMetadata({ params }: PageProps<"/pdf/[code]">): Promise<Metadata> {
  const { code } = await params;
  return { title: `${code} handout` };
}

export default async function HandoutPage({ params }: PageProps<"/pdf/[code]">) {
  await requireUser();
  const { code } = await params;
  if (!pdfPath(code)) notFound();
  return <PdfViewer src={`/pdf/${code}/file`} title={getUnit(code)?.chapterTitle ?? code} />;
}
