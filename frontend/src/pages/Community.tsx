import { useState } from 'react'
import type { CommunityTicket as Ticket } from '../api/types'
import { useCommunityTickets, usePublicFeatures } from '../api/hooks'
import { PageSpinner } from '../components/AppLayout'
import { PageHeader } from '../components/PageHeader'
import { RiskBadge } from '../components/RiskBadge'
import { OutcomeBadge } from '../components/saved/Outcome'
import { COPY } from '../config/copy'
import { market } from '../config/markets'

const date = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const PAGE_SIZE = 10

export default function Community() {
  const c = COPY.community
  const [page, setPage] = useState(1)
  const flags = usePublicFeatures()
  const tickets = useCommunityTickets(flags.data?.community_tickets === true)

  if (flags.isPending) return <PageSpinner />
  if (flags.isError) {
    return (
      <>
        <PageHeader eyebrow={c.eyebrow} title={c.title} />
        <div className="alert alert-danger" role="alert">
          {c.loadError} {flags.error.message}
        </div>
      </>
    )
  }
  if (!flags.data.community_tickets) {
    return (
      <>
        <PageHeader eyebrow={c.eyebrow} title={c.title} />
        <div className="alert alert-info" role="status">{c.disabled}</div>
      </>
    )
  }
  if (tickets.isPending) return <PageSpinner />
  if (tickets.isError && !tickets.data) {
    return (
      <>
        <PageHeader eyebrow={c.eyebrow} title={c.title} />
        <div className="alert alert-danger" role="alert">
          {c.loadError} {tickets.error.message}
        </div>
      </>
    )
  }

  const pages = tickets.data?.pages ?? []
  const loadedTickets = pages.flatMap((page) => page.tickets)
  const totalShared = pages.at(-1)?.total_shared ?? 0
  const totalPages = Math.max(1, Math.ceil(totalShared / PAGE_SIZE))
  const pageTickets = loadedTickets.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const results = {
    tickets: pageTickets,
    totalShared,
    won: pages.reduce((n, page) => n + page.won, 0),
    lost: pages.reduce((n, page) => n + page.lost, 0),
    pending: pages.reduce((n, page) => n + page.pending, 0),
  }
  const goToPage = async (target: number) => {
    if (target < 1 || target > totalPages || target === page || tickets.isFetchingNextPage) return
    let loaded = loadedTickets.length
    let hasMore = tickets.hasNextPage
    while ((target - 1) * PAGE_SIZE >= loaded && hasMore) {
      const result = await tickets.fetchNextPage()
      const loadedPages = result.data?.pages
      if (result.isError || !loadedPages) return
      loaded = loadedPages.reduce((count, response) => count + response.tickets.length, 0)
      hasMore = result.hasNextPage
    }
    if ((target - 1) * PAGE_SIZE < loaded || target === 1) setPage(target)
  }
  const visiblePageNumbers = Array.from({ length: Math.min(totalPages, 5) }, (_, index) => {
    const first = Math.max(1, Math.min(page - 2, totalPages - 4))
    return first + index
  })
  return (
    <>
      <PageHeader eyebrow={c.eyebrow} title={c.title}>
        {c.lead}
      </PageHeader>

      <section aria-label="Community ticket totals">
        <p className="small text-body-secondary">
          {c.sample(page, totalPages, results.tickets.length, results.totalShared, loadedTickets.length)}
        </p>
        <div className="row g-2">
          <div className="col-4">
            <CountCard label={c.wins} count={results.won} />
          </div>
          <div className="col-4">
            <CountCard label={c.losses} count={results.lost} />
          </div>
          <div className="col-4">
            <CountCard label={c.pending} count={results.pending} />
          </div>
        </div>
        <p className="small text-body-secondary mt-2 mb-0">{c.riskHelp}</p>
      </section>

      {results.tickets.length === 0 ? (
        <div className="td-surface p-3 mt-4">
          <p className="mb-0">{c.empty}</p>
        </div>
      ) : (
        <ul className="list-unstyled d-grid gap-3 mt-4">
          {results.tickets.map((ticket, index) => (
            <li key={`${ticket.created_at}-${index}`}>
              <CommunityTicket ticket={ticket} />
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <nav className="mt-4" aria-label={c.pagination}>
          <ul className="pagination justify-content-center flex-wrap mb-0">
            <li className={`page-item${page === 1 ? ' disabled' : ''}`}>
              <button type="button" className="page-link" onClick={() => void goToPage(page - 1)} disabled={page === 1 || tickets.isFetchingNextPage}>
                {c.previous}
              </button>
            </li>
            {visiblePageNumbers.map((pageNumber) => (
              <li key={pageNumber} className={`page-item${pageNumber === page ? ' active' : ''}`}>
                <button
                  type="button"
                  className="page-link"
                  aria-current={pageNumber === page ? 'page' : undefined}
                  onClick={() => void goToPage(pageNumber)}
                  disabled={tickets.isFetchingNextPage}
                >
                  {pageNumber}
                </button>
              </li>
            ))}
            <li className={`page-item${page === totalPages ? ' disabled' : ''}`}>
              <button type="button" className="page-link" onClick={() => void goToPage(page + 1)} disabled={page === totalPages || tickets.isFetchingNextPage}>
                {tickets.isFetchingNextPage ? c.loadingMore : c.next}
              </button>
            </li>
          </ul>
        </nav>
      )}
      {tickets.isFetchNextPageError && (
        <p className="alert alert-danger mt-3" role="alert">
          {c.moreError} {tickets.error.message}
        </p>
      )}
      <p className="small text-body-secondary mt-4">{COPY.disclaimer}</p>
    </>
  )
}

function CountCard({ label, count }: { label: string; count: number }) {
  return (
    <div className="td-surface p-2 p-sm-3 h-100" aria-label={`${label}: ${count}`}>
      <div className="small text-body-secondary">{label}</div>
      <div className="h4 td-num mb-0">{count}</div>
    </div>
  )
}

function CommunityTicket({ ticket }: { ticket: Ticket }) {
  const c = COPY.community
  const outcome = ticket.summary.outcome
  const title = `${c.anonymous} · ${date(ticket.created_at)}`
  return (
    <details className="td-surface td-community-ticket" aria-label={title}>
      <summary className="p-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h2 className="h6 mb-1">{c.anonymous}</h2>
            <p className="small text-body-secondary mb-0">
              {date(ticket.created_at)} · {c.legs(ticket.summary.legs)} · {c.progress(ticket.summary.settled, ticket.summary.legs)}
            </p>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <RiskBadge band={ticket.summary.risk_band} />
            {ticket.survival_mode && (
              <span className="badge text-bg-danger">High risk · Survival Mode</span>
            )}
            <OutcomeBadge outcome={outcome} label={COPY.saved.ticketOutcome[outcome]} />
          </div>
        </div>
      </summary>
      <ul className="list-unstyled mb-0 d-grid gap-2 px-3 pb-3">
        {ticket.legs.map((leg) => (
          <li key={leg.fixture.id} className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-top pt-2">
            <div>
              <div className="fw-semibold">
                {leg.fixture.home.name} v {leg.fixture.away.name}
              </div>
              <div className="small text-body-secondary">{market(leg.market).short}</div>
            </div>
            <div className="d-flex align-items-center gap-2">
              <RiskBadge band={leg.risk_band} />
              {leg.score && <span className="td-num fw-semibold">{leg.score.home}–{leg.score.away}</span>}
              <OutcomeBadge outcome={leg.outcome} label={COPY.saved.outcome[leg.outcome]} />
            </div>
          </li>
        ))}
      </ul>
    </details>
  )
}
