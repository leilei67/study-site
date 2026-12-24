import { setFavourite } from "@/app/arch/[code]/actions";

/** Adds a problem to my favourites on /profile/problems, or takes it off. */
export function StarButton({ code, on }: { code: string; on: boolean }) {
  return (
    <form action={setFavourite.bind(null, code, !on)}>
      <button className="btn sm out nowrap" aria-pressed={on} title={on ? "Remove from favourites" : "Add to favourites"} aria-label={`Favourite · ${code}`}>
        <span className="star" aria-hidden>{on ? "★" : "☆"}</span> Favourite
      </button>
    </form>
  );
}
