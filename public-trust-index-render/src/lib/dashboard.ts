import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import type { GovernanceData } from './governance'
export type Point = { year: number; quarter: number; integrity: number; corruption: number }
export type PledgeCounts = { completed: number; total: number }
export type FactCheckCounts = { incorrect: number; checked: number }
export type LegislativeRecord = {
  criminalCount: number | null
  pledges: PledgeCounts | null
  factChecks?: FactCheckCounts | null
  asOf: string
}
export type Person = {
  id: number
  name: string
  initials: string
  party: string
  region: string
  role: string
  summary: string
  tone: string
  history: Point[]
  legislative?: LegislativeRecord | null
}
export type Dataset = {
  people: Person[]
  updatedAt: string
  source: string
  methodology: string
  governance?: GovernanceData
}
export type Filters = { name: string; region: string; party: string; role: string }
export const emptyFilters: Filters = { name: '', region: '', party: '', role: '' }
const normalizeName = (name: string) => name.normalize('NFC').replace(/\s+/g, '').toLowerCase()

export function filterPeople(people: Person[], filters: Filters) {
  const name = normalizeName(filters.name)
  return people.filter(person =>
    (!name || normalizeName(person.name).includes(name)) &&
    (!filters.region || person.region === filters.region) &&
    (!filters.party || person.party === filters.party) &&
    (!filters.role || person.role === filters.role))
}
export const groupLabels = { all: '전체', party: '정당별', region: '지역별' }
export type Group = keyof typeof groupLabels
const formatPercent = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 1 })
export const pledgeRate = (pledges?: PledgeCounts | null) =>
  pledges && pledges.total > 0 ? formatPercent.format(pledges.completed / pledges.total) : '미집계'
export const factCheckRate = (checks?: FactCheckCounts | null) =>
  checks && checks.checked > 0 ? formatPercent.format(checks.incorrect / checks.checked) : '미집계'
export const criminalCases = (count?: number | null) => count == null ? '미집계' : `${count}건`
export function latest(person: Person) {
  return person.history.reduce<Point | undefined>((max, point) =>
    !max || point.year * 4 + point.quarter > max.year * 4 + max.quarter ? point : max, undefined)
}
export function average(people: Person[], metric: 'integrity' | 'corruption') {
  const values = people.map(person => latest(person)?.[metric]).filter(value => Number.isFinite(value))
  return values.length ? (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1) : '—'
}
export function useDashboard() {
  const [data, setData] = useState<Dataset>()
  const [checked, setChecked] = useState<Date>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt(value => value + 1)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    let busy = false
    async function load() {
      if (busy) return
      busy = true
      try {
        const response = await api('dashboard', { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error('조회 실패')
        const result: Dataset = await response.json()
        if (!Array.isArray(result.people)) throw new Error('형식 오류')
        if (!controller.signal.aborted) {
          setData(result)
          setChecked(new Date())
          setStatus('ready')
        }
      } catch {
        if (!controller.signal.aborted) setStatus('error')
      } finally {
        busy = false
      }
    }
    const initial = window.setTimeout(load, 0)
    const timer = window.setInterval(load, 60000)
    return () => {
      window.clearTimeout(initial)
      controller.abort()
      window.clearInterval(timer)
    }
  }, [attempt])
  return { data, checked, status, retry }
}
