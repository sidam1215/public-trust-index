import { ArrowUpRight, BarChart3, BookOpen, Info, LayoutDashboard, Scale, Search, ShieldCheck } from 'lucide-react'
import './shell.css'
export type Section = 'dashboard' | 'governance' | 'trends' | 'methodology'
export function Header({ active, onNavigate }: { active: Section; onNavigate: (section: Section) => void }) {
  return <header className="topbar">
    <div className="topbar-inner frame">
      <a href="#dashboard" className="brand" onClick={() => onNavigate('dashboard')}>
        <span className="brand-icon"><ShieldCheck size={23} strokeWidth={1.8} /></span>
        <span>공공신뢰지표<span className="brand-sub">PUBLIC TRUST INDEX</span></span>
      </a>
      <nav className="main-nav" aria-label="주 메뉴">
        <a href="#dashboard" className={active === 'dashboard' ? 'active' : undefined}
          aria-current={active === 'dashboard' ? 'location' : undefined}
          onClick={() => onNavigate('dashboard')}><LayoutDashboard size={16} />대시보드</a>
        <a href="#governance" className={active === 'governance' ? 'active' : undefined}
          aria-current={active === 'governance' ? 'location' : undefined}
          onClick={() => onNavigate('governance')}><Scale size={16} />국정 운영</a>
        <a href="#trends" className={active === 'trends' ? 'active' : undefined}
          aria-current={active === 'trends' ? 'location' : undefined}
          onClick={() => onNavigate('trends')}><BarChart3 size={17} />지표 추이</a>
        <a href="#methodology" className={active === 'methodology' ? 'active' : undefined}
          aria-current={active === 'methodology' ? 'location' : undefined}
          onClick={() => onNavigate('methodology')}><Info size={16} />산정 기준</a>
      </nav>
      <span className="demo-tag"><i /> 데모 데이터</span>
    </div>
  </header>
}
function HeroArt() {
  return <svg className="hero-art" viewBox="0 0 560 226" aria-hidden="true" fill="none">
    <defs>
      <pattern id="blueprint-grid" width="26" height="26" patternUnits="userSpaceOnUse">
        <path d="M 26 0 H 0 V 26" stroke="#90b6ef" strokeOpacity=".12" />
      </pattern>
      <linearGradient id="floor-fade"><stop stopColor="#86b1f1" stopOpacity="0" />
        <stop offset=".52" stopColor="#86b1f1" stopOpacity=".58" />
        <stop offset="1" stopColor="#86b1f1" stopOpacity="0" /></linearGradient>
      <linearGradient id="building-fill" x2="0" y2="1">
        <stop stopColor="#86afff" stopOpacity=".2" /><stop offset="1" stopColor="#86afff" stopOpacity=".05" />
      </linearGradient>
    </defs>
    <path d="M64 0h496v226H64z" fill="url(#blueprint-grid)" />
    <g stroke="#92baff" strokeOpacity=".19">
      <circle cx="345" cy="118" r="103" /><circle cx="345" cy="118" r="128" />
      <circle cx="345" cy="118" r="153" strokeDasharray="3 6" />
      <path d="M345 0v226M152 118h386" strokeDasharray="3 7" />
    </g>
    <path d="M20 185H550M100 200H550M142 211H528" stroke="url(#floor-fade)" />
    <g stroke="#a0c3ff" strokeWidth="1.25" strokeLinejoin="round">
      <path d="M239 95 345 40l106 55z" fill="url(#building-fill)" />
      <path d="M258 87 345 51l87 36zM247 95h196v10H247zM255 166h180v9H255zM244 175h202v10H244z"
        fill="url(#building-fill)" />
      <path d="M265 105h24v61h-24zM310 105h24v61h-24zM356 105h24v61h-24zM401 105h24v61h-24z"
        fill="url(#building-fill)" />
      <path d="M272 113v44m10-44v44m35-44v44m10-44v44m36-44v44m10-44v44m35-44v44m10-44v44"
        opacity=".38" />
      <circle cx="345" cy="72" r="6" />
    </g>
    <g stroke="#9fc9fe" opacity=".6" strokeWidth="1.25">
      <path d="m64 155 51-33 34 12 44-48 31 12m236 8 39-49 40 10" />
      <circle cx="115" cy="122" r="3" fill="#9fc9fe" /><circle cx="193" cy="86" r="3" fill="#9fc9fe" />
      <circle cx="499" cy="57" r="3" fill="#9fc9fe" /><path d="M192 52h12m-6-6v12m270 98h12m-6-6v12" />
    </g>
  </svg>
}
export function Hero({ onGuide }: { onGuide: () => void }) {
  return <section className="hero" aria-labelledby="hero-title">
    <HeroArt />
    <div className="hero-content">
      <div className="hero-label"><span /> 공공 데이터 리포트</div>
      <h1 id="hero-title">청렴 지표 대시보드</h1>
      <p>국정 운영과 예산 감시 지표를 살펴보고, 의원별 청렴도와 공약 이행을 비교해 보세요.</p>
      <div className="hero-links">
        <a href="#person-name-search"><Search size={15} aria-hidden="true" /> 의원 이름 검색</a>
        <a href="#methodology" onClick={onGuide}>지표 산정 기준 보기 <ArrowUpRight size={15} /></a>
        <a href="#law-terms"><BookOpen size={15} aria-hidden="true" /> 법령용어 검색</a>
      </div>
    </div>
  </section>
}
