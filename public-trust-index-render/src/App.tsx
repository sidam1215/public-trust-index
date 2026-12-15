import { useEffect, useState } from 'react'
import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { Header, Hero, type Section } from './components/Shell'
import AssemblyMembers from './components/AssemblyMembers'
import LawTerms from './components/LawTerms'
import './index.css'
export default function App() {
 const [active,setActive]=useState<Section>('dashboard')
 useEffect(()=>{document.title='공공 데이터 리포트 | 공직자 공개 기록'},[])
 return <><Header active={active} onNavigate={setActive}/><main id="dashboard" className="frame main-frame"><Hero onGuide={()=>setActive('methodology')}/><AssemblyMembers/><section id="methodology" className="panel" style={{padding:20,margin:'20px 0'}}><h2>자료 출처 및 조회 기준</h2><p>국회의원 정보는 열린국회정보 공개 API에서 조회합니다. 대통령 명단은 별도 공식 자료 기반이며 자동 갱신되지 않습니다. 실제 인물의 청렴·부패 점수는 산정하지 않습니다. 미제공 자료는 미제공으로 표시합니다.</p><a href="https://open.assembly.go.kr/" target="_blank" rel="noreferrer">열린국회정보 공식 자료</a></section><LawTerms/></main><footer className="site-footer"><div className="frame footer-inner"><span><ShieldCheck size={17}/> <strong>공공신뢰지표</strong> · 공직자 공개 기록</span><a href="#methodology">자료 출처 <ArrowUpRight size={15}/></a></div></footer></>
}
