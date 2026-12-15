import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, CircleAlert, Info, ShieldCheck } from 'lucide-react'
import { Header, Hero, type Section } from './components/Shell'
import { FilterPanel } from './components/Filters'
import { People, Stats } from './components/People'
import { Detail, Methodology } from './components/Details'
import Governance from './components/Governance'
import AssemblyMembers from './components/AssemblyMembers'
import LawTerms from './components/LawTerms'
import { emptyFilters, filterPeople, useDashboard } from './lib/dashboard'
import './index.css'
const TrendChart = lazy(() => import('./components/TrendChart'))
function sectionFromHash(): Section {
  const hash = window.location.hash.slice(1)
  return hash === 'governance' || hash === 'trends' || hash === 'methodology' ? hash : 'dashboard'
}
export default function App() {
  const { data, status, checked, retry } = useDashboard()
  const [filters, setFilters] = useState(emptyFilters)
  const [personId, setPersonId] = useState<number>()
  const [active, setActive] = useState<Section>(sectionFromHash)
  const visible = useMemo(() => filterPeople(data?.people ?? [], filters), [data, filters])
  const searching = Boolean(filters.name.trim())
  const noMatches = searching && (!filters.role || filters.role === '국회의원')
    ? '해당하는 의원이 없습니다.' : '검색 조건에 맞는 인물이 없습니다.'
  const reset = () => setFilters(emptyFilters)
  const pending = !data && status === 'loading'
  useEffect(() => {
    document.title = '청렴 지표 대시보드 | 공공신뢰지표'
    const onHash = () => setActive(sectionFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return <>
    <Header active={active} onNavigate={setActive} />
    <main id="dashboard" className="frame main-frame">
      <Hero onGuide={() => setActive('methodology')} />
      <AssemblyMembers />
      <details className="panel" style={{padding:16,margin:"20px 0"}}><summary style={{cursor:"pointer",fontWeight:600}}>가상 지표 예시 (실제 인물과 무관한 별도 데모)</summary>
      <div className="notice"><Info size={18} />
        <p><strong>데모 데이터 안내</strong><span>아래 데모 영역의 인물, 정당, 지표는 가상의 예시이며 위 실제 의원 검색과 무관합니다.</span></p>
      </div>
      {status === 'error' && <div className="notice error-notice" role="alert"><CircleAlert size={18} />
        <p>{data ? '새 데이터를 확인하지 못해 마지막 조회 결과를 표시합니다.' : '데이터를 불러오지 못했습니다.'}</p>
        <button type="button" onClick={retry}>다시 시도</button></div>}
      <div id="governance" className="governance-area">
        <Governance data={data?.governance} pending={pending} />
      </div>
      <div className="workspace">
        <FilterPanel people={data?.people ?? []} filters={filters} setFilters={setFilters} reset={reset}
          checked={checked} resultCount={searching && data ? visible.length : undefined} noMatches={noMatches} />
        <div className="workspace-main">
          <Stats people={visible} pending={!data} />
          <People people={visible} onSelect={setPersonId} pending={pending} unavailable={!data && !pending}
            reset={reset} noMatches={noMatches} />
          <section id="trends" aria-label="지표 추이" className="trend-area">
            {pending ? <div className="panel empty-panel" role="status">그래프 데이터를 불러오고 있습니다.</div> :
              data ? <Suspense fallback={<div className="panel empty-panel">그래프를 불러오고 있습니다.</div>}>
                <TrendChart people={visible} />
              </Suspense> :
                <div className="panel empty-panel">데이터를 불러오면 추이 그래프가 표시됩니다.</div>}
          </section>
          <Methodology data={data} />

        </div>
      </div>
      </details>
      <LawTerms />
    </main>
    <footer className="site-footer"><div className="frame footer-inner">
      <span><ShieldCheck size={17} /> <strong>공공신뢰지표</strong> <span>공직자 공식 공개 기록 조회</span></span>
      <a href="#methodology" onClick={() => setActive('methodology')}>데이터 및 산정 기준 <ArrowUpRight size={15} /></a>
    </div></footer>
    {personId !== undefined && <Detail person={data?.people.find(person => person.id === personId)} data={data}
      onClose={() => setPersonId(undefined)} />}
  </>
}
