"use client";
import { usePathname } from "next/navigation";

/** Title shown in the mint frame above the white panel, as on OTIS. Read here because the layout does not render again when I follow a link. */
export function FrameTitle() {
  const arch = usePathname().match(/^\/arch\/([^/]+)/);
  return arch && <div className="title">ARCH hints for {decodeURIComponent(arch[1])}</div>;
}
