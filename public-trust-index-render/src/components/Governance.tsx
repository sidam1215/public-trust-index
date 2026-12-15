import { useId, useState } from 'react'
import { AlertCircle, Info, Landmark, ShieldAlert } from 'lucide-react'
import type { GovernanceCategoryId, GovernanceData, GovernanceDomainId } from '../lib/governance'
import { GovernanceFigures } from './GovernanceFigures'
import './governance.css'
const DOMAIN_OPTIONS: readonly { id: 'all' | GovernanceDomainId; label: string }[] = [
  { id: 'all', label: '전체 지표' },
  { id: 'alignment', label: '표결·공익·연대' },
  { id: 'checks', label: '삼권분립·감시' },
  { id: 'budget', label: '예산·확정 오남용' },
  { id: 'impeachment', label: '탄핵 절차 영향' },
]

export default function Governance({
  data,
  pending = false,
}: {
  data?: GovernanceData
  pending?: boolean
}) {
  const headingId = useId()
  const categories = data?.categories ?? []
  const [selectedCategory, setSelectedCategory] = useState<GovernanceCategoryId>('ruling')
  const [selectedDomain, setSelectedDomain] = useState<'all' | GovernanceDomainId>('alignment')

  const activeCategory = categories.find(item => item.id === selectedCategory) ?? categories[0]
  const visibleMetrics = activeCategory?.metrics.filter(metric => selectedDomain === 'all' || metric.domain === selectedDomain) ?? []
  if (pending && !data) {
    return (
      <section className="panel gov-section" aria-labelledby={headingId} aria-busy="true">
        <div className="gov-header">
          <div className="gov-title-block">
            <div className="gov-title-row">
              <span className="gov-icon-badge" aria-hidden="true"><Landmark size={17} /></span>
              <h2 id={headingId}>국정·예산 감시 지표</h2>
              <span className="gov-demo-pill">데모 데이터</span>
            </div>
            <p className="gov-subtitle">집단별 가상 집계 지표를 불러오고 있습니다.</p>
          </div>
        </div>
        <div className="gov-skeleton-grid" role="status" aria-label="국정·예산 감시 지표를 불러오는 중">
          {[1, 2, 3, 4].map(key => <div className="gov-skeleton-card" key={key} />)}
        </div>
      </section>
    )
  }

  if (!data || !activeCategory) {
    return (
      <section className="panel gov-section" aria-labelledby={headingId}>
        <div className="gov-header">
          <div className="gov-title-block">
            <div className="gov-title-row">
              <span className="gov-icon-badge" aria-hidden="true"><Landmark size={17} /></span>
              <h2 id={headingId}>국정·예산 감시 지표</h2>
              <span className="gov-demo-pill">데모 데이터</span>
            </div>
          </div>
        </div>
        <div className="empty-panel">
          <AlertCircle size={22} aria-hidden="true" />
          <strong>국정·예산 감시 지표가 아직 준비되지 않았습니다.</strong>
          <span>데이터가 연결되면 정부·여당, 야당, 비례대표 의원별 가상 집계가 표시됩니다.</span>
        </div>
      </section>
    )
  }

  return (
    <section className="panel gov-section" aria-labelledby={headingId}>
      <div className="gov-header">
        <div className="gov-title-block">
          <div className="gov-title-row">
            <span className="gov-icon-badge" aria-hidden="true"><Landmark size={17} /></span>
            <h2 id={headingId}>국정·예산 감시 지표</h2>
            <span className="gov-demo-pill">{data.demoLabel}</span>
          </div>
          <p className="gov-subtitle">
            복잡한 가중 수식 없이 표본 수와 단순 건수·원비율(분자 ÷ 분모)만 투명하게 제시하는 가상 집단 비교입니다.
          </p>
        </div>
      </div>

      <div className="gov-controls-bar">
        <div className="gov-cat-tabs" role="group" aria-label="감시 집단 범주 선택">
          {categories.map(category => (
            <button
              key={category.id}
              type="button"
              className="gov-tab-btn"
              aria-pressed={activeCategory.id === category.id}
              onClick={() => setSelectedCategory(category.id)}
            >
              <span>{category.label}</span>
              {category.isOverlapGroup && <span className="gov-overlap-tag">여·야 중복 포함</span>}
            </button>
          ))}
        </div>

        <div className="gov-domain-tabs" role="group" aria-label="세부 영역 필터">
          {DOMAIN_OPTIONS.map(option => (
            <button
              key={option.id}
              type="button"
              className="gov-domain-btn"
              aria-pressed={selectedDomain === option.id}
              onClick={() => setSelectedDomain(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`gov-context-banner${activeCategory.isOverlapGroup ? ' is-overlap' : ''}`}>
        <div className="gov-context-top">
          <span className="gov-context-title">
            <Info size={15} aria-hidden="true" />
            {activeCategory.label} 집계 기준
          </span>
          <span className="gov-sample-chip">{activeCategory.sampleLabel}</span>
        </div>
        <p className="gov-context-desc">{activeCategory.shortDesc}</p>
        <div className="gov-overlap-callout">
          <ShieldAlert size={14} aria-hidden="true" />
          <span>{activeCategory.overlapNote}</span>
        </div>
      </div>

      <GovernanceFigures data={data} activeCategory={activeCategory}
        visibleMetrics={visibleMetrics} selectedDomain={selectedDomain} />
    </section>
  )
}
