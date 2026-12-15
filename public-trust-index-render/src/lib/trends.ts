import type { Person } from './dashboard'

export const metrics = ['integrity', 'corruption'] as const
export type Metric = typeof metrics[number]
export type Period = 1 | 3 | 5
export type Unit = 'yearly' | 'quarterly'
export type TrendPoint = {
  label: string
  fullLabel: string
  integrity: number | null
  corruption: number | null
  sampleCount: number
}

type Values = Record<Metric, number[]>
const makeValues = (): Values => ({ integrity: [], corruption: [] })
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

export function getTrend(people: Pick<Person, 'history'>[], period: Period, unit: Unit) {
  const years = people.flatMap(person => person.history.map(point => point.year))
  const points: TrendPoint[] = []
  if (!years.length) return { points, periodLabel: '' }
  const end = Math.max(...years)
  const start = end - period + 1
  const quarterly = unit === 'quarterly'
  const totals = new Map<number, { values: Values; count: number }>()
  let lastQuarter = 1

  for (const person of people) {
    const own = new Map<number, Values>()
    for (const point of person.history) {
      if (point.year < start) continue
      if (point.year === end) lastQuarter = Math.max(lastQuarter, point.quarter)
      const key = point.year * 4 + (quarterly ? point.quarter - 1 : 0)
      const values = own.get(key) || makeValues()
      for (const metric of metrics) {
        if (Number.isFinite(point[metric])) values[metric].push(point[metric])
      }
      own.set(key, values)
    }
    for (const [key, values] of own) {
      if (!values.integrity.length && !values.corruption.length) continue
      const total = totals.get(key) || { values: makeValues(), count: 0 }
      for (const metric of metrics) {
        if (values[metric].length) total.values[metric].push(mean(values[metric]))
      }
      total.count++
      totals.set(key, total)
    }
  }

  for (let year = start; year <= end; year++) {
    const limit = quarterly ? (year === end ? lastQuarter : 4) : 1
    for (let quarter = 1; quarter <= limit; quarter++) {
      const total = totals.get(year * 4 + quarter - 1)
      const score = (metric: Metric) => {
        const values = total?.values[metric]
        return values?.length ? Number(mean(values).toFixed(1)) : null
      }
      points.push({
        label: quarterly ? `${String(year).slice(-2)}.${quarter}Q` : `${year}`,
        fullLabel: quarterly ? `${year}년 ${quarter}분기` : `${year}년`,
        integrity: score('integrity'),
        corruption: score('corruption'),
        sampleCount: total?.count || 0,
      })
    }
  }
  return { points, periodLabel: start === end ? `${end}년` : `${start}–${end}년` }
}
