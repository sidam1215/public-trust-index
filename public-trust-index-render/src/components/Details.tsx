import { lazy, Suspense, useEffect, useRef } from 'react'
import { BookOpen, CircleAlert, Database, X } from 'lucide-react'
import { criminalCases, factCheckRate, latest, pledgeRate, type Dataset, type Person } from '../lib/dashboard'
import { Portrait } from './People'
const TrendChart = lazy(() => import('./TrendChart'))
function updatedLabel(updatedAt?: string) {
  if (!updatedAt) return '미집계'
  const date = new Date(updatedAt)
  if (!Number.isFinite(date.valueOf())) return '미집계'
  return `${date.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false })} (KST)`
}
export function Methodology({ data }: { data?: Dataset }) {
  return <section id="methodology" className="panel methodology" aria-labelledby="guide-title">
    <h2 id="guide-title"><BookOpen size={20} /> 지표 산정 기준</h2>
    <p>{data?.methodology || '가상 데이터를 활용하여 지표 표시와 비교 방식을 설명합니다.'}</p>
    <dl className="guide-grid">
      <div><dt>청렴 점수</dt><dd>0~100점 범위에서 높을수록 청렴도가 높은 것으로 설정한 예시 지표입니다.</dd></div>
      <div><dt>부패지수</dt><dd>0~100점 범위에서 높을수록 부패 수준이 높은 것으로 설정한 별도 예시 지표입니다.</dd></div>
      <div><dt>목록과 그룹 집계</dt><dd>인물별 최신 관측값의 단순 평균입니다. 누락된 지표값은 평균에서 제외합니다.</dd></div>
      <div><dt>추이 집계</dt><dd>해당 기간에 관측값이 있는 인물의 평균입니다. 연도별은 인물별 분기 평균을 먼저 구합니다.</dd></div>
      <div><dt>의원 범죄 이력</dt><dd>유죄가 확정된 가상 사건 수입니다. 수사·의혹은 포함하지 않으며, 미집계는 0건을 뜻하지 않습니다.</dd></div>
      <div><dt>공약 이행지수</dt><dd>완료 공약 수 ÷ 평가 대상 공약 수 × 100. 부분 이행은 완료로 세지 않으며 청렴 점수와 별개입니다.</dd></div>
      <div><dt>거짓말 지수 (팩트체크 불일치율)</dt><dd>사실과 불일치한 발언 수 ÷ 검증한 발언 수 × 100. 검증 표본만 반영하며 고의성을 판단하지 않습니다.</dd></div>
    </dl>
    <div className="source-line"><Database size={15} /> <span>출처: {data?.source || '가상 예시 자료'}<br />
      자료 갱신: {updatedLabel(data?.updatedAt)}</span></div>
  </section>
}
function LegislativeDetails({ record }: { record: Person['legislative'] }) {
  const pledges = record?.pledges
  const checks = record?.factChecks
  return <section className="legislative-detail" aria-labelledby="legislative-title">
    <h3 id="legislative-title">의원 활동 지표 <span>가상 예시</span></h3>
    <dl>
      <div>
        <dt>범죄 이력</dt>
        <dd>{criminalCases(record?.criminalCount)}</dd>
        <dd className="legislative-note">유죄가 확정된 가상 사건만 집계합니다. 수사나 의혹은 포함하지 않습니다.</dd>
      </div>
      <div>
        <dt>공약 이행지수</dt>
        <dd>{pledgeRate(pledges)}</dd>
        <dd className="legislative-note">
          {pledges ? `평가 대상 ${pledges.total}건 중 ${pledges.completed}건 완료` : '공약 집계 자료 없음'}
        </dd>
      </div>
      <div>
        <dt>거짓말 지수 <small>(팩트체크 불일치율)</small></dt>
        <dd>{factCheckRate(checks)}</dd>
        <dd className="legislative-note">
          {checks ? `검증한 발언 ${checks.checked}건 중 사실 불일치 ${checks.incorrect}건. 고의 여부는 판단하지 않습니다.` : '검증된 발언 자료 없음'}
        </dd>
      </div>
    </dl>
    <p>{record && <>기준일: <time dateTime={record.asOf}>{record.asOf}</time> · </>}실제 의원의 기록이 아닙니다.</p>
  </section>
}
export function Detail({ person, data, onClose }: { person?: Person; data?: Dataset; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const previous = document.activeElement
    if (!dialog) return
    const overflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])
  const point = person ? latest(person) : undefined
  return <dialog ref={ref} className="detail-dialog" aria-labelledby="detail-title"
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="detail-inner">
      <header className="detail-header">
        {person && <Portrait person={person} />}
        <div><h2 id="detail-title">{person?.name || '인물 상세 정보'}</h2>
          {person && <p>{person.party} · {person.region} · {person.role}</p>}</div>
        <button className="close-detail" type="button" aria-label="상세 정보 닫기" autoFocus onClick={onClose}>
          <X size={21} />
        </button>
      </header>
      {!person ? <div className="empty-panel"><CircleAlert size={22} />인물 정보를 찾을 수 없습니다.</div> : <>
        <p className="detail-summary">{person.summary}</p>
        <div className="detail-values">
          <div><span>청렴 점수</span><strong>{point?.integrity ?? '미집계'}
            {point && <small> / 100점</small>}</strong></div>
          <div><span>부패지수</span><strong>{point?.corruption ?? '미집계'}
            {point && <small> / 100점</small>}</strong></div>
        </div>
        <p className="detail-period">{point ? `관측 기준: ${point.year}년 ${point.quarter}분기` : '관측 자료 없음'}</p>
        {person.role === '국회의원' && <LegislativeDetails record={person.legislative} />}
        <Suspense fallback={<div className="panel empty-panel">그래프를 불러오고 있습니다.</div>}>
          <TrendChart people={[person]} compact />
        </Suspense>
        <div className="detail-source"><strong>데모 데이터 · 출처와 산정 기준</strong>
          <p>{data?.source || '가상 예시 자료'} — 실제 인물과 정당을 평가한 자료가 아닙니다.</p>
          <p>{data?.methodology}</p>
          <p>자료 갱신: {updatedLabel(data?.updatedAt)}</p>
        </div>
      </>}
    </div>
  </dialog>
}
