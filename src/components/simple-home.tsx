import Link from "next/link";
import { nextProblem, type Startable } from "@/lib/next-up";

type Listed = Startable & { title: string };

/** The dashboard in the simple view: what to do next, then every unit. */
export function SimpleHome({ books }: { books: { title: string; units: Listed[] }[] }) {
  const next = nextProblem(books.flatMap((b) => b.units));
  return (
    <>
      <h1>Problem units</h1>
      {next && <Link className="simple-next" href={`/arch/${next.problem.code}`}>
        <span className="small">{next.unit.status === "started" ? "Continue" : "Start here"}</span>
        <b>{next.problem.title}</b>
        <span className="small">{next.unit.title}</span>
      </Link>}
      {!books.length && <p className="muted">No units here. Switch to the full view to add some back.</p>}
      {books.map(({ title, units }) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul className="simple-list">{units.map((u) => {
            const solved = u.problems.filter((p) => p.solved).length;
            return <li key={u.code}><Link href={`/unit/${u.code}`}><span>{u.title}</span>
              <span className="small muted">{u.status === "done" || u.status === "stretch" ? "✓ " : ""}{solved} of {u.problems.length} solved</span></Link></li>;
          })}</ul>
        </section>
      ))}
    </>
  );
}
