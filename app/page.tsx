import { type Ledger, org, read } from "@/lib/ledger";
import {
  activeDepartments,
  cost,
  eligible,
  jobs,
  type Opening,
  perAccepted,
  rank,
} from "@/lib/market";
import { Frame, Input, Money, Op } from "./ui";
export const dynamic = "force-dynamic";
const endpoint = "/api/market";
function Job({ job: j, s }: { job: Opening; s: Ledger }) {
  const sorted = rank(j),
    blind = j.bids.some((b) => b.score === undefined);
  return (
    <section>
      <div className="row">
        <h2>{j.title}</h2>
        <span className="badge">{j.closed ? "Closed" : `${j.bids.length} trials`}</span>
      </div>
      <p>{j.brief}</p>
      <p className="muted">
        <Money cents={j.cap} /> ceiling · {j.minimum}/100 minimum quality
      </p>
      {!j.closed && j.bids.length > 0 && (
        <article>
          <small>Recommendation</small>
          <h3>
            {blind
              ? "Finish blind scoring to reveal offers"
              : sorted[0]
                ? `${sorted[0].name} · lowest cost per accepted output`
                : "Hire nobody"}
          </h3>
        </article>
      )}
      {j.bids.map((b, i) => {
        const q = s.requests.find((r) => r.id === b.request);
        return (
          <article key={b.id}>
            <div className="row">
              <h3>
                Trial {i + 1}
                {!blind && ` · ${b.name} / ${b.version}`}
              </h3>
              <span className="badge">{b.score === undefined ? "Unscored" : `${b.score}/100`}</span>
            </div>
            <p>{b.artifact}</p>
            <p>{b.review}</p>
            {!blind && (
              <>
                <p>
                  {b.delivery} · {b.portfolio}
                </p>
                <p className="muted">
                  <Money cents={b.rate} /> {b.price} × {b.units} + <Money cents={b.overhead} />{" "}
                  overhead
                </p>
                <b>
                  <Money cents={cost(b)} /> total · <Money cents={perAccepted(b)} /> per accepted
                  output
                </b>
                <p>
                  {q?.status} {b.holdout}
                </p>
              </>
            )}
            {!j.closed && (
              <form action={endpoint} method="post">
                <input type="hidden" name="job" value={j.id} />
                <input type="hidden" name="bid" value={b.id} />
                {b.score === undefined ? (
                  <>
                    <Input name="score" kind="number" label="Quality out of 100" limit={100} />
                    <Input name="review" label="Evidence and revision quality" limit={800} />
                    <Op name="grade">Lock score</Op>
                  </>
                ) : !blind && !q && eligible(j, b) ? (
                  <>
                    <label>
                      Budget owner
                      <select name="department">
                        {activeDepartments(s).map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                    </label>
                    <Op name="request">Request local appointment in Forum</Op>
                  </>
                ) : q?.status === "executed" && !b.holdout ? (
                  <>
                    <Input name="result" limit={1000} label="Holdout outcome and actual cost" />
                    <Op name="holdout">Record production result</Op>
                  </>
                ) : null}
              </form>
            )}
          </article>
        );
      })}
      {!j.closed && (
        <>
          <details open={!j.bids.length}>
            <summary>+ Register an audition</summary>
            <form method="post" action={endpoint}>
              <input type="hidden" name="job" value={j.id} />
              <div className="pair">
                <Input name="name" label="Worker" />
                <Input name="version" label="Version" />
              </div>
              <Input name="portfolio" label="Portfolio evidence and rights" limit={500} />
              <Input
                name="artifact"
                label="Anonymized sample and revision"
                kind="area"
                limit={1000}
              />
              <div className="pair">
                <label>
                  Delivery
                  <select name="delivery">
                    <option>Hosted</option>
                    <option>Runnable</option>
                  </select>
                </label>
                <label>
                  Price basis
                  <select name="price">
                    <option>per output</option>
                    <option>per 1K tokens</option>
                    <option>subscription</option>
                    <option>fixed</option>
                  </select>
                </label>
                <Input name="rate" kind="number" label="Rate (US cents)" />
                <Input name="units" kind="number" label="Billable units" value="1" />
                <Input name="overhead" kind="number" label="Review & rework (cents)" value="0" />
                <Input name="accepted" kind="number" label="Accepted outputs" />
              </div>
              <Op name="bid">Save trial</Op>
            </form>
          </details>
          <form method="post" action={endpoint}>
            <input type="hidden" name="job" value={j.id} />
            <Op name="close">Close search</Op>
          </form>
        </>
      )}
    </section>
  );
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const s = await read(),
    openings = jobs(s);
  return (
    <Frame org={org()} market>
      <div className="row intro">
        <div>
          <small>Agora &nbsp; / &nbsp; EVP Human resources</small>
          <h1>Specialist searches</h1>
        </div>
        <a href="#opening" className="button">
          + New opening
        </a>
      </div>
      {(await searchParams).error && (
        <p className="error">Check the offer, score and search status.</p>
      )}
      <div className="grid">
        <div>
          {!openings.length && (
            <section className="hero">
              <small>Private roster</small>
              <h2>Who can deliver the brief?</h2>
              <p>
                Open a role, record comparable auditions and score revisions before revealing the
                price. Compare the cost of accepted work against your own team.
              </p>
              <a href="#opening" className="button">
                Create your first search →
              </a>
            </section>
          )}
          {openings.map((j) => (
            <Job key={j.id} job={j} s={s} />
          ))}
        </div>
        <div>
          <section id="opening">
            <h2>New opening</h2>
            <form method="post" action={endpoint}>
              <Input name="title" label="Role" />
              <Input
                kind="area"
                label="Brief, eligibility, rights and revision rubric"
                name="brief"
                limit={1500}
              />
              <div className="pair">
                <Input label="Cap (US cents)" name="cap" kind="number" />
                <Input label="Quality floor" name="minimum" kind="number" limit={100} value="80" />
              </div>
              <Op name="open">Open search</Op>
            </form>
          </section>
          <section>
            <h2>How selection works</h2>
            <p>
              Offers must meet your quality floor and budget. Zero accepted outputs rule out a bid.
              Lower cost per accepted output wins, then higher quality.
            </p>
            <p className="muted">
              Record completed trials only. Local appointments grant no access, incur no charges and
              create no external contracts. Refresh after a Forum decision.
            </p>
          </section>
        </div>
      </div>
    </Frame>
  );
}
