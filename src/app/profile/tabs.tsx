import Link from "next/link";

/** The bar at the top of my profile: the profile itself, under my name, my favourite problems, and where my points came from. */
export function ProfileTabs({ name, at }: { name: string; at: "/profile" | "/profile/problems" | "/profile/points" }) {
  return (
    <nav className="cf-tabs" aria-label="Profile">
      {([["/profile", name], ["/profile/problems", "Problems"], ["/profile/points", "Points"]] as const).map(([href, label]) =>
        <Link key={href} href={href} aria-current={href === at ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
