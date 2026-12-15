import { BookOpenCheck, Landmark, Scale, Wallet } from 'lucide-react'
import type { GovernanceCategory, GovernanceData, GovernanceDomainId, GovernanceMetric } from '../lib/governance'
const DOMAIN_LABELS: Record<GovernanceDomainId, string> = {
  alignment: '표결·공익·연대',
  checks: '삼권분립·감시',
  budget: '예산·오남용',
  impeachment: '탄핵 절차 영향',
}

function formatRatio(metric: GovernanceMetric) {
  if (metric.ratioPercent === null || metric.denominator <= 0) return '미집계'
  return `${metric.ratioPercent.toFixed(1)}%`
}

function formatFraction(metric: GovernanceMetric) {
  return `${metric.numerator.toLocaleString('ko-KR')} / ${metric.denominator.toLocaleString('ko-KR')}${metric.unit}`
}

function updatedLabel(updatedAt?: string) {
  if (!updatedAt) return '미집계'
  const parsed = new Date(updatedAt)
  if (!Number.isFinite(parsed.valueOf())) return '미집계'
  return `${parsed.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false })} (KST)`
}

function DomainIcon({ domain }: { domain: GovernanceDomainId }) {
  if (domain === 'checks') return <Scale size={14} aria-hidden="true" />
  if (domain === 'budget') return <Wallet size={14} aria-hidden="true" />
  if (domain === 'impeachment') return <BookOpenCheck size={14} aria-hidden="true" />
  return <Landmark size={14} aria-hidden="true" />
}

export function GovernanceFigures({ data, activeCategory, visibleMetrics, selectedDomain }: {
  data: GovernanceData
  activeCategory: GovernanceCategory
  visibleMetrics: GovernanceMetric[]
  selectedDomain: 'all' | GovernanceDomainId
}) {
  const categories = data.categories
  const allMetricKeys = categories[0]?.metrics ?? []
  return <>
      <div className="gov-metrics-grid">
        {visibleMetrics.map(metric => {
          const width = metric.ratioPercent === null ? 0 : Math.max(0, Math.min(100, metric.ratioPercent))
          return (
            <article className={`gov-card tone-${metric.tone}`} key={metric.key}>
              <div className="gov-card-top">
                <div className="gov-badges">
                  <span className="gov-domain-chip">
                    <DomainIcon domain={metric.domain} /> {DOMAIN_LABELS[metric.domain]}
                  </span>
                  {metric.isProxy && <span className="gov-proxy-chip">대리 지표(Proxy)</span>}
                </div>
              </div>

              <h3 className="gov-card-title">{metric.title}</h3>

              <div className="gov-figure-row">
                <div className="gov-ratio-value">
                  {formatRatio(metric)}
                  <small> ({metric.countLabel})</small>
                </div>
                <span className="gov-raw-fraction" title={`${metric.countLabel} ÷ ${metric.denominatorLabel}`}>
                  {formatFraction(metric)}
                </span>
              </div>

              <div className="gov-bar-track" aria-hidden="true">
                <span className="gov-bar-fill" style={{ width: `${width}%` }} />
              </div>

              <div className="gov-card-meta">
                <div>
                  <strong>산정 방식:</strong> {metric.measureDesc}
                </div>
                <div>
                  <strong>표본·한계:</strong> {metric.limitNote}
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {(selectedDomain === 'all' || selectedDomain === 'impeachment') && (
        <div className="gov-impeachment-box" role="region" aria-label="탄핵소추·권한대행 국정 영향 참고">
          <div className="gov-impeachment-head">
            <h3>
              <Scale size={15} aria-hidden="true" />
              탄핵 절차·권한대행 기간 영향 (중립 절차 지표)
            </h3>
            <span className="gov-neutral-badge">위법성·인용 여부 단정 배제</span>
          </div>
          <div className="gov-impeachment-stats">
            <div className="gov-imp-stat">
              <span>가상 직무정지·대행 기간</span>
              <strong>{activeCategory.impeachmentContext.suspendedDays}일</strong>
            </div>
            <div className="gov-imp-stat">
              <span>진행·대기 헌법 절차</span>
              <strong>{activeCategory.impeachmentContext.pendingProcedures}건</strong>
            </div>
            <div className="gov-imp-stat">
              <span>일정 순연·보류 안건</span>
              <strong>{activeCategory.impeachmentContext.deferredBills}건</strong>
            </div>
          </div>
          <p className="gov-impeachment-note">
            {activeCategory.impeachmentContext.neutralNotice} · {data.neutralityNote}
          </p>
        </div>
      )}

      <details className="gov-details">
        <summary>세 집단 원비율·표본 비교표 및 산정 한계 보기</summary>
        <div className="gov-compare-wrap">
          <table className="gov-compare-table" aria-label="집단별 국정·예산 감시 지표 원비율 비교">
            <thead>
              <tr>
                <th scope="col">지표</th>
                {categories.map(category => (
                  <th scope="col" key={category.id}>
                    {category.label}
                    {category.isOverlapGroup ? ' (중복)' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allMetricKeys.map(row => (
                <tr key={row.key}>
                  <th scope="row">{row.title}</th>
                  {categories.map(category => {
                    const found = category.metrics.find(m => m.key === row.key)
                    return (
                      <td key={category.id}>
                        {found ? `${formatRatio(found)} (${found.numerator}/${found.denominator}${found.unit})` : '—'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="gov-foot-notes">
          <span><strong>산정 원칙:</strong> {data.methodologyNote}</span>
          <span><strong>중복 안내:</strong> {data.overlapOverview}</span>
          <span><strong>가상 자료 갱신:</strong> {updatedLabel(data.updatedAt)}</span>
        </div>
      </details>
  </>
}
