import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { type Metric, type TrendPoint } from '../lib/trends'

export const labels = { integrity: '청렴 점수', corruption: '부패지수' }
const ink = { integrity: 'var(--tc-integrity)', corruption: 'var(--tc-corruption)' }
export const formatScore = (value: number | null) => value === null ? '미집계' : `${value.toFixed(1)}점`

type TooltipRow = { payload?: TrendPoint }

function ChartTooltip({ active, payload, series }: { active?: boolean; payload?: TooltipRow[]; series: Metric[] }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return <div className="tc-tooltip" role="status">
    <div className="tc-tooltip-label">{point.fullLabel}</div>
    <div className="tc-tooltip-list">
      {series.map(metric => <div className="tc-tooltip-row" key={metric}>
        <span className="tc-tooltip-name"><Swatch metric={metric} />{labels[metric]}</span>
        <span className="tc-tooltip-val">{formatScore(point[metric])}</span>
      </div>)}
    </div>
    <div className="tc-tooltip-meta">{point.sampleCount ? `관측 인물 ${point.sampleCount}명` : '관측 자료 없음'}</div>
  </div>
}

export function Swatch({ metric }: { metric: Metric }) {
  return <span className={`tc-legend-swatch tc-legend-swatch--${metric}`} aria-hidden="true" />
}

export function TrendPlot({ points, series, syncId }: { points: TrendPoint[]; series: Metric[]; syncId?: string }) {
  const split = series.length === 1
  const fontSize = split ? 11 : 12
  return <div className={split ? 'tc-split-canvas' : 'tc-canvas'}>
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} syncId={syncId} accessibilityLayer margin={{ top: 10, right: 12, left: -12, bottom: 2 }}>
        <CartesianGrid stroke="var(--tc-border)" strokeDasharray="2 4" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: 'var(--tc-muted)', fontSize }}
          axisLine={{ stroke: 'var(--tc-border)' }} tickLine={false} minTickGap={13} tickMargin={8} />
        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: 'var(--tc-muted)', fontSize }}
          axisLine={false} tickLine={false} width={42} />
        <Tooltip filterNull={false} content={<ChartTooltip series={series} />}
          cursor={{ stroke: 'var(--tc-border)', strokeDasharray: '3 3' }} />
        {series.map(metric => <Line key={metric} type="linear" dataKey={metric} name={labels[metric]}
          stroke={ink[metric]} strokeWidth={2.4} strokeDasharray={metric === 'corruption' ? '6 4' : undefined}
          dot={{ r: points.length <= 6 ? 4 : 2.5, fill: ink[metric], strokeWidth: 0 }}
          activeDot={{ r: 5, fill: ink[metric], stroke: 'var(--tc-surface)', strokeWidth: 2 }}
          connectNulls={false} isAnimationActive={false} />)}
      </LineChart>
    </ResponsiveContainer>
  </div>
}
