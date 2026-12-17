// Pure: NFR-6, a concept not reviewed for 6 months is flagged "review due".
export const REVIEW_MONTHS = 6

export function reviewDue(lastReviewed: string, now: Date = new Date()): boolean {
  const d = new Date(`${lastReviewed}T00:00:00Z`)
  const limit = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - REVIEW_MONTHS, now.getUTCDate()),
  )
  return d < limit
}
