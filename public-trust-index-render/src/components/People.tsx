import { ArrowRight, ArrowDownWideNarrow, Flag, SearchX, ShieldCheck, Users, Activity } from 'lucide-react'
import { useState } from 'react'
import { average, criminalCases, factCheckRate, groupLabels, latest, pledgeRate } from '../lib/dashboard'
import type { Group, Person } from '../lib/dashboard'
import './people.css'
export function Portrait({ person }: { person: Person }) {
  const varied = person.id % 3
  return <span className={`portrait tone-${person.tone}`} aria-hidden="true">
    <svg viewBox="0 0 56 56" fill="none">
      <circle cx="28" cy="28" r="28" fill="currentColor" opacity=".12" />
      <path d="M8 56c1-12 8-17 20-17s19 5 20 17" fill="currentColor" opacity=".9" />
      <path d="m23 39 5 13 5-13" fill="white" opacity=".9" />
      <path d="m26 36 2 5 3-5v-5h-5z" fill="#edd2b9" />
      {varied === 1 && <path d="M16 31V23a12 12 0 0 1 24 0v15l-9-2-10 3z" fill="#364763" />}
      <ellipse cx="28" cy="25" rx="9" ry="11" fill="#f4dcc6" />
      {varied === 1 ? <path d="M17 26V22a11 11 0 0 1 22-1v6l-5-9c-4 4-9 6-17 8z" fill="#364763" />
        : <path d="M19 26c-3-3-3-11 1-13 4-4 14-4 17 2 2 3 1 7 0 10l-3-7c-5 4-10 1-15 8z"
          fill="#364763" />}
      {varied === 2 && <path d="M20 25h6v4h-6zm10 0h6v4h-6zm-4 1h4" stroke="#364763" strokeWidth=".8" />}
    </svg>
  </span>
}
export function Stats({ people, pending }: { people: Person[]; pending: boolean }) {
  const entries = [
    { label: '조회 인물', value: people.length, unit: '명', Icon: Users, tone: 'blue' },
    { label: '평균 청렴 점수', value: average(people, 'integrity'), unit: '점', Icon: ShieldCheck, tone: 'teal' },
    { label: '평균 부패지수', value: average(people, 'corruption'), unit: '점', Icon: Activity, tone: 'amber' },
  ]
  return <section className="kpis" aria-label="선택 조건의 요약 지표">
    {entries.map(({ label, value, unit, Icon, tone }) => <div className="panel kpi" key={label}>
      <span className={`stat-icon tone-${tone}`}><Icon size={20} strokeWidth={1.75} /></span>
      <div><div className="stat-label">{label}</div><div className="stat-value">
        {pending ? '—' : value}{!pending && value !== '—' && <span>{unit}</span>}
      </div></div>
    </div>)}
  </section>
}
function PersonCard({ person, onSelect }: { person: Person; onSelect: (id: number) => void }) {
  const score = latest(person)?.integrity
  const checks = person.legislative?.factChecks
  return <button className="panel person-card" type="button" onClick={() => onSelect(person.id)}>
    <div className="person-top">
      <Portrait person={person} />
      <div className="identity"><h3>{person.name}</h3><span>{person.role} <b>·</b> {person.region}</span></div>
      <span className={`party-badge tone-${person.tone}`}>{person.party}</span>
    </div>
    <div className="score-line"><span>청렴 점수</span><strong>{score ?? '—'}<small> / 100</small></strong></div>
    <div className="score-track" aria-hidden="true"><span style={{ width: `${score ?? 0}%` }} /></div>
    <div className="person-foot"><span title={person.summary}>{person.summary || '등록된 요약이 없습니다.'}</span>
      <ArrowRight size={15} aria-hidden="true" /></div>
    {person.role === '국회의원' && <div className="person-legislative">
      <span className="person-demo">가상</span>
      <span>범죄 이력 <strong>{criminalCases(person.legislative?.criminalCount)}</strong></span>
      <span>공약 이행 <strong>{pledgeRate(person.legislative?.pledges)}</strong></span>
      <span className="person-fact-check">
        <span>거짓말 지수 <span className="person-fact-label">(팩트체크 불일치율)</span></span>
        <strong>{factCheckRate(checks)}</strong>
        {checks && checks.checked > 0 && <span className="person-fact-count">
          검증 {checks.checked}건 중 불일치 {checks.incorrect}건
        </span>}
      </span>
    </div>}
  </button>
}
export function People({ people, onSelect, pending, unavailable, reset, noMatches }: {
  people: Person[]; onSelect: (id: number) => void; pending: boolean; unavailable: boolean; reset: () => void
  noMatches: string
}) {
  const [group, setGroup] = useState<Group>('all')
  const [order, setOrder] = useState('integrity')
  const sorted = [...people].sort((a, b) => order === 'name' ? a.name.localeCompare(b.name, 'ko') :
    order === 'corruption' ? (latest(a)?.corruption ?? 101) - (latest(b)?.corruption ?? 101) :
      (latest(b)?.integrity ?? -1) - (latest(a)?.integrity ?? -1))
  const groups = group === 'all' ? [{ name: '', people: sorted }] :
    [...new Set(sorted.map(person => person[group]))].sort((a, b) => a.localeCompare(b, 'ko'))
      .map(name => ({ name, people: sorted.filter(person => person[group] === name) }))
  return <section id="people-results" className="people-section" aria-labelledby="people-title"
    aria-busy={pending} tabIndex={-1}>
    <div className="people-heading">
      <div><div className="section-title-row"><h2 id="people-title">인물별 청렴도</h2>
        {!pending && !unavailable && <span className="people-count">{people.length}명</span>}
      </div><p>인물 카드를 선택하면 상세 지표와 기간별 추이를 볼 수 있습니다.</p></div>
    </div>
    <div className="people-toolbar">
      <div className="segments" role="group" aria-label="비교 기준">
        {(Object.keys(groupLabels) as Group[]).map(key => <button type="button" key={key}
          onClick={() => setGroup(key)} aria-pressed={group === key}>{groupLabels[key]}</button>)}
      </div>
      <label className="sort-control"><ArrowDownWideNarrow size={15} /><select aria-label="정렬 기준"
        value={order} onChange={event => setOrder(event.target.value)}>
        <option value="integrity">청렴 점수 높은 순</option><option value="corruption">부패지수 낮은 순</option>
        <option value="name">이름 가나다순</option>
      </select></label>
    </div>
    {pending ? <div className="people-grid" role="status" aria-label="인물을 불러오는 중">
      {[1, 2, 3].map(key => <div className="panel skeleton-card" key={key} />)}
    </div> : unavailable ? <div className="panel empty-panel">데이터를 불러오면 인물 목록이 표시됩니다.</div> :
      !people.length ? <div className="panel empty-panel"><SearchX size={25} />
        <strong>{noMatches}</strong><span>이름이나 필터 조건을 바꿔 보세요.</span>
        <button type="button" onClick={reset}>필터 초기화</button></div> :
        groups.map(bucket => <div className="person-group" key={bucket.name || 'all'}>
          {bucket.name && <div className="group-heading" title="선택된 인물의 최신 관측값 단순 평균">
            <h3><Flag size={15} /> {bucket.name} <span>{bucket.people.length}명</span></h3>
            <span>최신 점수 단순 평균 · 청렴 <b>{average(bucket.people, 'integrity')}</b> · 부패 <b>
              {average(bucket.people, 'corruption')}</b></span>
          </div>}
          <div className="people-grid">
            {bucket.people.map(person => <PersonCard key={person.id} person={person} onSelect={onSelect} />)}
          </div>
        </div>)}
  </section>
}
