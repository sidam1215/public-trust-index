import { useId, useMemo, useState } from 'react'
import { BarChart3, TrendingUp } from 'lucide-react'
import type { Person } from '../lib/dashboard'
import { getTrend, metrics, type Period, type Unit } from '../lib/trends'
import { formatScore, labels, Swatch, TrendPlot } from './TrendPlot'
import './chart.css'
function Switch<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void
}) {
  return <div className="tc-segmented" role="group" aria-label={label}>
    {options.map(([key, text]) => <button key={key} type="button"
      className={`tc-seg-btn${key === value ? ' is-active' : ''}`} aria-pressed={key === value}
      onClick={() => onChange(key)}>{text}</button>)}
  </div>
}
const periods = [[5, '최근 5년'], [3, '최근 3년'], [1, '최근 1년']] as const
const units = [['yearly', '연도별'], ['quarterly', '분기별']] as const
const views = [['combined', '함께 보기'], ['split', '분리 보기']] as const
export default function TrendChart({ people, compact = false }: {
  people: Pick<Person, 'history'>[]; compact?: boolean
}) {
  const id = useId()
  const [period, setPeriod] = useState<Period>(5)
  const [unit, setUnit] = useState<Unit>('yearly')
  const [view, setView] = useState<'combined' | 'split'>('combined')
  const { points, periodLabel } = useMemo(() => getTrend(people, period, unit), [people, period, unit])
  const available = points.some(point => point.sampleCount > 0)
  return <section className={`tc-panel${compact ? ' tc-panel--compact' : ''}`} aria-labelledby={id}>
    <div className="tc-header">
      <div className="tc-title-block">
        <div className="tc-heading-row">
          <span className="tc-icon-badge" aria-hidden="true"><TrendingUp size={15} /></span>
          <h2 className="tc-title" id={id}>청렴·부패 지표 추이</h2>
        </div>
        <p className="tc-subtitle">선택된 인물의 기간별 평균 지표입니다.</p>
      </div>
      <div className="tc-controls">
        <Switch<Period> label="조회 기간" options={periods} value={period} onChange={setPeriod} />
        <Switch<Unit> label="집계 단위" options={units} value={unit} onChange={setUnit} />
        <Switch<'combined' | 'split'> label="차트 보기 방식" options={views} value={view} onChange={setView} />
      </div>
    </div>
    {!available ? <div className="tc-empty" role="status">
      <BarChart3 className="tc-empty-icon" size={28} aria-hidden="true" />
      <p className="tc-empty-title">표시할 추이 데이터가 없습니다.</p>
      <p className="tc-empty-desc">검색 조건을 바꾸거나 다른 기간을 선택해 보세요.</p>
    </div> : <>
      <div className="tc-legend-bar">
        <div className="tc-legend-items">
          {metrics.map(metric => <span className="tc-legend-item" key={metric}>
            <Swatch metric={metric} /> {labels[metric]} (0–100점)
          </span>)}
        </div>
        <span className="tc-legend-note">{periodLabel} · 선택 인물 {people.length}명</span>
      </div>
      {view === 'combined' ? <TrendPlot points={points} series={[...metrics]} /> :
        <div className="tc-split-grid">
          {metrics.map(metric => <div className="tc-split-card" key={metric}>
            <div className="tc-split-header">
              <span className="tc-split-title"><Swatch metric={metric} /> {labels[metric]}</span>
              <span className="tc-split-unit">{metric === 'integrity' ? '높을수록 양호' : '낮을수록 양호'}</span>
            </div>
            <TrendPlot points={points} series={[metric]} syncId={id} />
          </div>)}
        </div>}
      <details className="tc-values">
        <summary>그래프 데이터 표 보기</summary>
        <table aria-label={`${periodLabel} 지표 데이터`}>
          <thead><tr><th scope="col">기간</th><th scope="col">청렴 점수</th><th scope="col">부패지수</th>
            <th scope="col">인원</th></tr></thead>
          <tbody>{points.map(point => <tr key={point.fullLabel}>
            <th scope="row">{point.fullLabel}</th><td>{formatScore(point.integrity)}</td>
            <td>{formatScore(point.corruption)}</td><td>{point.sampleCount}명</td>
          </tr>)}</tbody>
        </table>
      </details>
    </>}
  </section>
}
