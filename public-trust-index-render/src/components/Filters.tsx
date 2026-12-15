import { Search, SlidersHorizontal, RotateCcw, ChevronDown, MapPin, Flag, BriefcaseBusiness } from 'lucide-react'
import type { Filters, Person } from '../lib/dashboard'
const fields = [
  { key: 'region', label: '지역', Icon: MapPin },
  { key: 'party', label: '정당', Icon: Flag },
  { key: 'role', label: '직책', Icon: BriefcaseBusiness },
] as const
export function FilterPanel({ people, filters, setFilters, reset, checked, resultCount, noMatches }: {
  people: Person[]; filters: Filters; setFilters: (filters: Filters) => void; reset: () => void; checked?: Date
  resultCount?: number; noMatches: string
}) {
  const count = Object.values(filters).filter(value => value.trim()).length
  return <aside className="sidebar" aria-label="인물 검색 및 필터">
    <section className="panel filter-panel">
      <div className="filter-heading">
        <h2><SlidersHorizontal size={18} /> 검색 필터 {count > 0 && <span className="count-dot">{count}</span>}</h2>
        <button className="reset-button" onClick={reset} title="필터 초기화"><RotateCcw size={13} /> 초기화</button>
      </div>
      <div className="filter-body">
        <label className="filter-field">
          <span>인물 이름</span>
          <span className="field-control"><Search size={16} />
            <input id="person-name-search" type="search" value={filters.name} placeholder="이름을 입력하세요"
              autoComplete="off" aria-controls="people-results"
              onChange={event => setFilters({ ...filters, name: event.target.value })} />
          </span>
        </label>
        {fields.map(({ key, label, Icon }) => <label className="filter-field" key={key}>
          <span>{label}</span>
          <span className="field-control"><Icon size={15} />
            <select value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
              <option value="">모든 {label}</option>
              {[...new Set(people.map(person => person[key]))].sort((a, b) => a.localeCompare(b, 'ko')).map(value =>
                <option key={value} value={value}>{value}</option>)}
            </select>
            <ChevronDown className="field-chevron" size={14} />
          </span>
        </label>)}
      </div>
      <p className="search-status" role="status">
        {resultCount === 0 ? noMatches : resultCount !== undefined ? `검색 결과 ${resultCount}명` : ''}
      </p>
      {Boolean(resultCount) && <a className="search-results-link" href="#people-results">검색 결과 보기</a>}
      <p className="filter-foot"><i /> 조건을 변경하면 바로 반영됩니다.</p>
    </section>
    <div className="data-stamp">
      <span className="data-dot" />
      <div><strong>데이터 조회</strong><span>{checked ? `마지막 확인 ${checked.toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
      })} (KST)` : '아직 조회하지 않았습니다.'}</span></div>
    </div>
  </aside>
}
