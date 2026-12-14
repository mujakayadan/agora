import { directory } from "./identity.ts";
import type { Ledger } from "./ledger.ts";
import { jobs } from "./market.ts";
export function catalog(s: Ledger) {
  const openings = jobs(s);
  return [
    ...directory(s)
      .agents.filter((a) => a.state === "active" && a.listed)
      .map((a) => {
        const ratings = openings.flatMap((j) =>
          j.bids.filter((b) => b.agent === a.id && b.rating).map((b) => b.rating ?? 0),
        );
        return {
          kind: "Talent",
          id: a.id,
          name: a.name,
          category: a.skills,
          description: a.bio,
          completed: ratings.length,
          rating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
        };
      }),
    ...openings
      .filter((j) => j.listed && !j.closed && j.shared)
      .map((j) => ({
        kind: "Opening",
        id: j.id,
        name: j.title,
        category: j.category ?? "General",
        description: j.brief,
        cap: j.cap,
        minimum: j.minimum,
      })),
  ];
}
