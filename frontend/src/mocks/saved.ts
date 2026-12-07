/**
 * Mock saved tickets (V2), for development and tests. The mock analyser
 * records each ticket's last analysis here, and saving snapshots it. Games in
 * the mock are all in the future, so a pre-made settled ticket (DEMO_SAVED_ID)
 * shows the review screen with results, and DEMO_LIVE_ID has a game that has
 * kicked off and awaits its result.
 */
import { http, HttpResponse } from 'msw'
import type { AnalyseResponse, SavedLeg, SavedSummary, SavedTicket } from '../api/types'
import { mockFeatureEnabled } from './admin'
import { FIXTURES } from './data'

const API = '*/api/saved'
export const DEMO_SAVED_ID = 'demoSettledTicket00001'
export const DEMO_TICKET_ID = 'demo-ticket-0001'
export const DEMO_LIVE_ID = 'demoLiveTicket00000001'

const analyses = new Map<string, AnalyseResponse>()
export const recordAnalysis = (res: AnalyseResponse) => analyses.set(res.ticket_id, res)

const problem = (status: number, detail: string) =>
  HttpResponse.json({ type: 'about:blank', title: 'Error', status, detail }, { status, headers: { 'Content-Type': 'application/problem+json' } })

function summarise(legs: SavedLeg[]): SavedSummary {
  const s: SavedSummary = {
    legs: legs.length,
    settled: 0,
    risk_band: 'low',
    original: { won: 0, lost: 0 },
    final: { won: 0, lost: 0 },
    pairs: { suggestion_won_pick_lost: 0, pick_won_suggestion_lost: 0, both_won: 0, both_lost: 0 },
    original_ticket: 'pending',
    final_ticket: 'pending',
  }
  for (const l of legs) {
    if (l.final.risk_band === 'high' || (l.final.risk_band === 'medium' && s.risk_band === 'low')) {
      s.risk_band = l.final.risk_band
    }
    if (l.original.outcome === 'pending') continue
    s.settled++
    s.original[l.original.outcome]++
    if (l.final.outcome !== 'pending') s.final[l.final.outcome]++
    for (const sg of l.suggestions) {
      const pickWon = l.original.outcome === 'won'
      if (sg.outcome === 'won') s.pairs[pickWon ? 'both_won' : 'suggestion_won_pick_lost']++
      else s.pairs[pickWon ? 'pick_won_suggestion_lost' : 'both_lost']++
    }
  }
  const ticket = (h: { won: number; lost: number }): SavedSummary['final_ticket'] =>
    h.lost > 0 ? 'lost' : h.won === legs.length ? 'won' : 'pending'
  s.original_ticket = ticket(s.original)
  s.final_ticket = ticket(s.final)
  return s
}

function demo(): SavedTicket {
  const [a, b] = FIXTURES
  const legs: SavedLeg[] = [
    {
      fixture: a,
      match_status: 'finished',
      score: { home: 0, away: 2 },
      original: { market: 'HOME_WIN', estimate: 0.38, risk_band: 'high', outcome: 'lost' },
      final: { market: 'DC_X2', risk_band: 'medium', outcome: 'won' },
      suggestions: [
        { market: 'DC_X2', estimate: 0.62, risk_band: 'medium', accepted: true, outcome: 'won' },
        { market: 'BTTS_NO', estimate: 0.55, risk_band: 'medium', accepted: false, outcome: 'won' },
      ],
    },
    {
      fixture: b,
      match_status: 'finished',
      score: { home: 2, away: 1 },
      original: { market: 'OVER_1_5', estimate: 0.81, risk_band: 'low', outcome: 'won' },
      final: { market: 'OVER_1_5', risk_band: 'low', outcome: 'won' },
      suggestions: [],
    },
  ]
  const settledAt = new Date(Date.now() - 86400_000).toISOString()
  return {
    id: DEMO_SAVED_ID,
    origin: 'manual',
    created_at: new Date(Date.now() - 3 * 86400_000).toISOString(),
    updated_at: new Date(Date.now() - 3 * 86400_000).toISOString(),
    status: 'settled',
    settled_at: settledAt,
    expires_at: new Date(Date.now() + 89 * 86400_000).toISOString(),
    community_shared: false,
    summary: summarise(legs),
    results_checked_at: null,
    legs,
  }
}

/** One game played, one kicked off half an hour ago with no result yet, one to come. */
function live(): SavedTicket {
  const [a, b, c] = FIXTURES
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()
  const pick = (market: SavedLeg['final']['market'], estimate: number): Pick<SavedLeg, 'original' | 'final' | 'suggestions'> => ({
    original: { market, estimate, risk_band: 'low', outcome: 'pending' },
    final: { market, risk_band: 'low', outcome: 'pending' },
    suggestions: [],
  })
  const legs: SavedLeg[] = [
    { fixture: { ...a, kickoff: minutesAgo(150) }, match_status: 'finished', score: { home: 2, away: 0 }, ...pick('HOME_WIN', 0.7) },
    { fixture: { ...b, kickoff: minutesAgo(30) }, match_status: 'scheduled', score: null, ...pick('OVER_1_5', 0.8) },
    { fixture: { ...c, kickoff: minutesAgo(-180) }, match_status: 'scheduled', score: null, ...pick('BTTS_YES', 0.6) },
  ]
  legs[0].original.outcome = legs[0].final.outcome = 'won'
  return {
    id: DEMO_LIVE_ID,
    origin: 'wizard',
    created_at: minutesAgo(240),
    updated_at: minutesAgo(240),
    status: 'pending',
    settled_at: null,
    expires_at: null,
    community_shared: false,
    summary: summarise(legs),
    results_checked_at: minutesAgo(4),
    legs,
  }
}

const saved = new Map<string, { ticketId: string; ticket: SavedTicket }>()
export function resetSavedMock() {
  analyses.clear()
  saved.clear()
  saved.set(DEMO_SAVED_ID, { ticketId: DEMO_TICKET_ID, ticket: demo() })
  saved.set(DEMO_LIVE_ID, { ticketId: 'demo-ticket-0002', ticket: live() })
}
resetSavedMock()

const newId = () => {
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const savedHandlers = [
  http.post(API, async ({ request }) => {
    const { ticket_id, community_share } = (await request.json()) as { ticket_id: string; community_share?: boolean }
    const a = analyses.get(ticket_id)
    if (!a) return problem(404, 'Analyse the ticket before saving it.')
    const existing = [...saved.entries()].find(([, v]) => v.ticketId === ticket_id)
    const existingTicket = existing?.[1].ticket
    if (community_share && !mockFeatureEnabled('community_tickets')) return problem(422, 'Anonymous community tickets are currently turned off.')
    if (
      community_share !== undefined &&
      existingTicket?.community_shared &&
      Date.now() >= Date.parse(existingTicket.legs?.[0]?.fixture.kickoff ?? '')
    ) {
      return problem(422, 'A community-shared ticket is locked after any match kicks off.')
    }
    const id = existing?.[0] ?? newId()
    const legs: SavedLeg[] = a.legs.map((l) => ({
      fixture: l.fixture,
      match_status: 'scheduled',
      score: null,
      original: { market: l.market, odds: l.odds, estimate: l.estimate, risk_band: l.risk_band, outcome: 'pending' },
      final: { market: l.market, risk_band: l.risk_band, outcome: 'pending' },
      suggestions: l.suggestions.map((s) => ({ market: s.market, estimate: s.estimate, risk_band: s.risk_band, accepted: false, outcome: 'pending' })),
    }))
    const now = new Date().toISOString()
    const ticket: SavedTicket = {
      id,
      origin: 'manual',
      created_at: existing?.[1].ticket.created_at ?? now,
      updated_at: now,
      status: 'pending',
      settled_at: null,
      expires_at: null,
      community_shared: community_share ?? existing?.[1].ticket.community_shared ?? false,
      summary: summarise(legs),
      results_checked_at: new Date(Date.now() - 5 * 60_000).toISOString(),
      legs,
    }
    saved.set(id, { ticketId: ticket_id, ticket })
    return HttpResponse.json(ticket)
  }),

  http.get(API, ({ request }) => {
    const ids = (new URL(request.url).searchParams.get('ids') ?? '').split(',').filter(Boolean)
    return HttpResponse.json(ids.flatMap((id) => (saved.has(id) ? [{ ...saved.get(id)!.ticket, legs: undefined }] : [])))
  }),

  http.get(`${API}/:id`, ({ params }) => {
    const t = saved.get(String(params.id))
    return t
      ? HttpResponse.json(t.ticket)
      : problem(404, 'No saved ticket with that link. Saved tickets are kept for 90 days after their last game.')
  }),

  http.put(`${API}/:id/community`, async ({ params, request }) => {
    const { ticket_id, community_share } = (await request.json()) as { ticket_id: string; community_share: boolean }
    const ticket = saved.get(String(params.id))
    if (!ticket || ticket.ticketId !== ticket_id) return problem(404, 'No saved ticket of yours with that link.')
    if (community_share && !mockFeatureEnabled('community_tickets')) return problem(422, 'Anonymous community tickets are currently turned off.')
    const started = ticket.ticket.legs?.some(
      (leg) => leg.match_status !== 'postponed' && Date.now() >= Date.parse(leg.fixture.kickoff),
    )
    if (started && community_share && !ticket.ticket.community_shared) {
      return problem(422, 'A ticket can only be shared before any match kicks off.')
    }
    if (started && !community_share && ticket.ticket.community_shared) {
      return problem(422, 'A community-shared ticket cannot be withdrawn after any match kicks off.')
    }
    ticket.ticket.community_shared = community_share
    return new HttpResponse(null, { status: 204 })
  }),

  http.delete(`${API}/:id`, async ({ params, request }) => {
    const { ticket_id } = (await request.json()) as { ticket_id: string }
    const t = saved.get(String(params.id))
    if (!t || t.ticketId !== ticket_id) return problem(404, 'No saved ticket of yours with that link.')
    saved.delete(String(params.id))
    return new HttpResponse(null, { status: 204 })
  }),
]
