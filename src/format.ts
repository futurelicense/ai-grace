export function usd(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}

export function parseEconomics(fields: Record<string, string>) {
  const keys = ['base', 'next', 'count', 'rate', 'cost'] as const
  const values = { base: 0, next: 0, count: 0, rate: 0, cost: 0 }
  for (const key of keys) {
    const raw = (fields[key] ?? '').trim()
    if (!/^\d+(\.\d+)?$/.test(raw)) return null
    const value = Number(raw)
    if (!Number.isFinite(value) || value < 0 || value > 10_000_000) return null
    values[key] = value
  }
  return values
}
