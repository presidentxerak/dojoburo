/** The plan chosen on the pricing page, kept in the browser while the account is being created. */
export const PLAN_WISH = 'plan-wish'
export function takeWish(): string {
  try {
    const v = localStorage.getItem(PLAN_WISH); localStorage.removeItem(PLAN_WISH)
    const m = /^(solo|business|enterprise)\.(month|year)$/.exec(v ?? '')
    return m ? `/settings?plan=${m[1]}&every=${m[2]}` : ''
  } catch { return '' }
}
