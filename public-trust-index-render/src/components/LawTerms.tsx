import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, BookOpenText, ChevronLeft, ChevronRight, ExternalLink, Info, Search } from 'lucide-react'
import { api } from '../lib/api'
import './law-terms.css'
type LawTerm = { id: string; name: string; detail: string | null; detailUrl: string | null }
type LawTermResults = { items: LawTerm[]; page: number; totalCount: number | null; hasNext: boolean }
type SearchRequest = { query: string; page: number }
type SearchKind = 'terms' | 'bills'
const billFields = [
  ['number', '의안번호'], ['proposer', '발의자'], ['committee', '소관위원회'],
  ['status', '처리결과'], ['proposedAt', '발의일'],
] as const
function formatBills(value: unknown): unknown {
  if (!value || typeof value !== 'object') return null
  const data = value as Record<string, unknown>
  if (!Array.isArray(data.items)) return null
  return { ...data, items: data.items.map((item: unknown) => {
    if (!item || typeof item !== 'object') return null
    const bill = item as Record<string, unknown>
    if (!billFields.every(([key]) => bill[key] === null || typeof bill[key] === 'string')) return null
    const detail = billFields.map(([key, label]) => `${label}: ${bill[key] || '미제공'}`).join('\n')
    return { id: bill.id, name: bill.name, detail, detailUrl: null }
  }) }
}
// Only link to HTTPS addresses belonging to the official service or the law information center.
function officialUrl(value: string | null): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    const official = host === 'koreaconnect.kr' || host.endsWith('.koreaconnect.kr') ||
      host === 'law.go.kr' || host.endsWith('.law.go.kr')
    return url.protocol === 'https:' && official && !url.username && !url.password && !url.port ? url.href : null
  } catch {
    return null
  }
}
function validResults(value: unknown): value is LawTermResults {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>
  return Array.isArray(data.items) && data.items.every((item: unknown) => {
    if (!item || typeof item !== 'object') return false
    const term = item as Record<string, unknown>
    return typeof term.id === 'string' && typeof term.name === 'string' &&
      (term.detail === null || typeof term.detail === 'string') &&
      (term.detailUrl === null || typeof term.detailUrl === 'string')
  }) && Number.isInteger(data.page) && (data.page as number) > 0 &&
    (data.totalCount === null || (Number.isInteger(data.totalCount) && (data.totalCount as number) >= 0)) &&
    typeof data.hasNext === 'boolean'
}
function statusMessage(status: number, isBills: boolean): string {
  if (status === 400 || status === 422) return '검색어를 확인한 뒤 다시 검색해 주세요.'
  if (status === 401 || status === 403) return '외부 서비스 인증에 실패했습니다. 관리자에게 문의해 주세요.'
  if (status === 429) return '조회 요청이 많습니다. 잠시 후 다시 시도해 주세요.'
  if (isBills && status === 503) return '국회 데이터 서비스가 연결되지 않았거나 현재 이용할 수 없습니다.'
  if (isBills && status === 502) return '국회 데이터 서비스 연결 또는 응답 처리에 실패했습니다.'
  if (isBills && status === 504) return '국회 데이터 서비스 응답 시간이 초과되었습니다.'
  if (status === 503) return '외부 서비스를 현재 이용할 수 없습니다. 잠시 후 다시 시도해 주세요.'
  if (status === 502 || status === 504) return '외부 서비스에서 응답을 받지 못했습니다. 잠시 후 다시 시도해 주세요.'
  return '법령용어를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'
}
const billErrorMessages = new Set([
  '국회 데이터 서비스 인증키가 등록되지 않았습니다.',
  '국회 데이터 서비스에 연결하지 못했습니다.',
  '국회 데이터 서비스가 정상 응답을 반환하지 않았습니다.',
  '국회 데이터 서비스 응답을 처리하지 못했습니다.',
])
export default function LawTerms() {
  const id = useId()
  const [kind, setKind] = useState<SearchKind>('terms')
  const isBills = kind === 'bills'
  const label = isBills ? '의안명' : '법령용어'
  const [input, setInput] = useState('')
  const [validation, setValidation] = useState('')
  const [request, setRequest] = useState<SearchRequest | null>(null)
  const [results, setResults] = useState<LawTermResults | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  function changeKind(next: SearchKind) {
    controller.current?.abort()
    setKind(next)
    setInput('')
    setValidation('')
    setRequest(null)
    setResults(null)
    setError('')
    setStatus('idle')
  }
  async function search(next: SearchRequest) {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    setRequest(next)
    setResults(null)
    setError('')
    setStatus('loading')
    try {
      const params = new URLSearchParams({ query: next.query, page: String(next.page) })
      const endpoint = isBills ? 'assembly-bills' : 'law-terms'
      const response = await api(`${endpoint}?${params}`, { signal: current.signal, cache: 'no-store' })
      if (!response.ok) {
        const fallback = statusMessage(response.status, isBills)
        const body = isBills ? await response.json().catch(() => null) : null
        const detail = typeof body?.detail === 'string' && billErrorMessages.has(body.detail) ? body.detail : fallback
        if (!current.signal.aborted) {
          setError(detail)
          setStatus('error')
        }
        return
      }
      const payload: unknown = await response.json()
      const data = isBills ? formatBills(payload) : payload
      if (!validResults(data) || data.page !== next.page) throw new Error('invalid response')
      if (!current.signal.aborted) {
        setResults(data)
        setStatus('ready')
      }
    } catch {
      if (!current.signal.aborted) {
        setError(`${isBills ? '국회 의안을' : '법령용어를'} 불러오지 못했습니다. 연결 상태를 확인해 주세요.`)
        setStatus('error')
      }
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'loading') return
    const query = input.trim()
    if (!query) {
      setValidation(`검색할 ${label}${isBills ? '을' : '를'} 입력해 주세요.`)
      return
    }
    if (query.length > 100) {
      setValidation('검색어는 100자 이내로 입력해 주세요.')
      return
    }
    setValidation('')
    void search({ query, page: 1 })
  }
  return <section id="law-terms" className="panel law-terms" aria-labelledby={`${id}-title`}>
    <div className="law-terms-header">
      <div className="law-terms-title-row">
        <span className="law-terms-icon" aria-hidden="true"><BookOpenText size={19} /></span>
        <h2 id={`${id}-title`}>{isBills ? '국회 의안 검색' : '법령용어 검색'}</h2>
        <span className="law-terms-badge">외부 데이터</span>
      </div>
      <p>{isBills ? '제22대 국회 의원이 발의한 법률안을 이름으로 검색해 보세요.' :
        '궁금한 법령용어를 검색하고 제공되는 상세 정보를 확인해 보세요.'}</p>
    </div>
    <div className="law-terms-notice"><Info size={16} aria-hidden="true" />
      <p><strong>데모 데이터와 별도</strong><span>{isBills ?
        '출처: 열린국회정보 의원발의 법률안. 실제 의안 자료이며 위 대시보드의 가상 지표와 무관합니다.' :
        '디지털융합플랫폼에서 조회한 법령용어이며, 위 대시보드의 가상 지표와 무관합니다.'}</span></p>
    </div>
    <form className="law-terms-form" onSubmit={submit} noValidate>
      <label className="law-terms-kind">검색 유형
        <select value={kind} onChange={event => changeKind(event.target.value === 'bills' ? 'bills' : 'terms')}>
          <option value="terms">법령용어</option>
          <option value="bills">국회 의안</option>
        </select>
      </label>
      <label htmlFor={`${id}-query`}>{label}</label>
      <div className="law-terms-search-row">
        <div className="law-terms-input-wrap"><Search size={17} aria-hidden="true" />
          <input id={`${id}-query`} type="search" value={input} maxLength={100}
            placeholder={isBills ? '예: 지방자치법' : '검색할 용어를 입력하세요'}
            autoComplete="off" aria-invalid={Boolean(validation)}
            aria-describedby={`${id}-help${validation ? ` ${id}-error` : ''}`}
            onChange={event => { setInput(event.target.value); if (validation) setValidation('') }} />
        </div>
        <button className="law-terms-submit" type="submit" disabled={status === 'loading'}>
          <Search size={16} aria-hidden="true" /> 검색
        </button>
      </div>
      <p id={`${id}-help`} className="law-terms-help">검색어를 입력한 뒤 검색 버튼을 눌러 주세요. 최대 100자</p>
      {validation && <p id={`${id}-error`} className="law-terms-validation" role="alert">{validation}</p>}
    </form>
    <div className="law-terms-results" aria-busy={status === 'loading'}>
      {status === 'idle' && <div className="law-terms-empty"><Search size={23} aria-hidden="true" />
        <strong>검색어를 입력해 주세요</strong><span>검색 결과가 이곳에 표시됩니다.</span></div>}
      {status === 'loading' && <div className="law-terms-empty" role="status">
        <span className="law-terms-spinner" aria-hidden="true" />
        <strong>{isBills ? '국회 의안을' : '법령용어를'} 검색하고 있습니다.</strong></div>}
      {status === 'error' && <div className="law-terms-empty law-terms-error" role="alert">
        <AlertCircle size={23} aria-hidden="true" /><strong>검색에 실패했습니다.</strong><span>{error}</span>
        {request && <button type="button" onClick={() => void search(request)}>다시 시도</button>}</div>}
      {status === 'ready' && results && request && <>
        <div className="law-terms-result-head" role="status">
          <h3>검색 결과 <span>{results.totalCount !== null ? `총 ${results.totalCount.toLocaleString('ko-KR')}건` : `현재 페이지 ${results.items.length}건`}</span></h3>
          <p>‘{request.query}’ · {results.page}페이지</p>
        </div>
        {results.items.length === 0 ? <div className="law-terms-empty"><Search size={23} aria-hidden="true" />
          <strong>검색 결과가 없습니다.</strong><span>다른 검색어로 다시 검색해 보세요.</span></div> :
          <ul className="law-terms-list">{results.items.map((item, index) => {
            const url = officialUrl(item.detailUrl)
            return <li className="law-terms-item" key={`${item.id}-${index}`}>
              <div><h4>{item.name}</h4><p>{item.detail?.trim() || (url ?
                '상세 보기에서 용어 정보를 확인할 수 있습니다.' : '제공된 상세 정보가 없습니다.')}</p></div>
              {url && <a href={url} target="_blank" rel="noopener noreferrer">상세 보기 <ExternalLink size={14} aria-hidden="true" /><span className="law-terms-sr-only"> (새 창)</span></a>}
            </li>
          })}</ul>}
        <nav className="law-terms-pagination" aria-label={`${isBills ? '국회 의안' : '법령용어'} 검색 결과 페이지`}>
          <button type="button" disabled={results.page <= 1} onClick={() => void search({ query: request.query, page: results.page - 1 })}>
            <ChevronLeft size={16} aria-hidden="true" /> 이전</button>
          <span aria-current="page">{results.page}페이지</span>
          <button type="button" disabled={!results.hasNext} onClick={() => void search({ query: request.query, page: results.page + 1 })}>
            다음 <ChevronRight size={16} aria-hidden="true" /></button>
        </nav>
      </>}
    </div>
  </section>
}
