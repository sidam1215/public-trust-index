import MemberSummary from './MemberSummary'
import Presidents from './Presidents'
import MemberVotes from './MemberVotes'
import MemberBills from './MemberBills'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import './assembly-members.css'
type Member = {id:string; name:string; party:string; district:string; districtType:string; committee:string; terms:string; elected:string; photo:string; career:string}
const partyName=(m:Member)=>m.party.trim()||'소속 미제공'
function Photo({m}:{m:Member}){const [failed,setFailed]=useState(false);return !failed&&/^https:\/\//i.test(m.photo)?<img src={m.photo} alt="" loading="lazy" onError={()=>setFailed(true)}/>:<span className="am-placeholder" aria-hidden="true">사진 없음</span>}
export default function AssemblyMembers(){
 const [scope,setScope]=useState('members')
 const [query,setQuery]=useState(''),[items,setItems]=useState<Member[]>([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[party,setParty]=useState(''),[selected,setSelected]=useState<Member|null>(null),[historical,setHistorical]=useState(false),[updated,setUpdated]=useState(''),[tab,setTab]=useState('종합 현황'),[submitted,setSubmitted]=useState('')
 async function load(history=false,q=''){setBusy(true);setStatus('');setItems([]);setSelected(null);setUpdated('');try{const res=await api(history?'assembly-members?query='+encodeURIComponent(q.trim()):'current-members');const d=await res.json();if(!res.ok)throw new Error(typeof d.detail==='string'?d.detail:'조회 실패');setItems(d.items);setUpdated(d.updatedAt||'');if(!d.items.length)setStatus('검색 결과 없음')}catch(e){setStatus(e instanceof Error?e.message:'조회 실패')}finally{setBusy(false)}}
 useEffect(()=>{void load()},[])
 const dialogRef=useRef<HTMLDialogElement>(null)
 const [region,setRegion]=useState('')
 useEffect(()=>{const d=dialogRef.current;if(selected&&scope==='members'&&d&&!d.open)d.showModal()},[selected,scope])
 const regionName=(m:Member)=>m.districtType.includes('비례')?'비례대표':m.district.trim().split(/\s+/)[0]||'미제공'
 const regions=Array.from(new Set(items.map(regionName))).sort((a,b)=>a.localeCompare(b,'ko'))
 const groups=Array.from(new Set(items.map(partyName))).map(name=>({name,count:items.filter(m=>partyName(m)===name).length})).sort((a,b)=>{const priority=(p:string)=>p==='더불어민주당'?0:p==='무소속'?2: p==='소속 미제공'?3:1;return priority(a.name)-priority(b.name)||b.count-a.count||a.name.localeCompare(b.name,'ko')})
 const visible=items.filter(m=>(historical||!party||partyName(m)===party)&&(historical||!region||regionName(m)===region)&&(historical||!query.trim()||m.name.includes(query.trim()))).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
 return <section id="real-member-search" className="panel am-section">
 <h2>공직자 공개정보 검색</h2><p>공식 공개 기록을 제공합니다. 인물별 평가 점수는 산정하지 않습니다.</p><div className="am-controls">{[['members','국회의원'],['presidents','대통령'],['other','기타 공직자']].map(([key,label])=><button key={key} aria-pressed={scope===key} onClick={()=>setScope(key)}>{label}</button>)}</div>
 {scope==='presidents'&&<Presidents onHistory={name=>{setScope('members');setHistorical(true);setQuery(name);setSubmitted('');setParty('');setRegion('');void load(true,name)}}/>}
 {scope==='other'&&<div><h3>기타 공직자 공식 자료</h3><p>인물 통합 검색은 아직 연결되지 않았습니다.</p><p><a href="https://www.opm.go.kr/" target="_blank" rel="noreferrer">국무총리·국무조정실</a></p><p><a href="https://www.molit.go.kr/USR/WPGE0201/m_37089/DTL.jsp" target="_blank" rel="noreferrer">중앙행정기관·지방자치단체 공식 사이트 목록</a></p><p><a href="https://www.nec.go.kr/" target="_blank" rel="noreferrer">중앙선거관리위원회</a></p></div>}
 {scope==='members'&&<>
 <div className="am-controls"><button disabled={busy} aria-pressed={!historical} onClick={()=>{setHistorical(false);setSubmitted('');setQuery('');setParty('');setRegion('');void load()}}>현직 의원</button><button disabled={busy} aria-pressed={historical} onClick={()=>{setHistorical(true);setSubmitted('');setQuery('');setParty('');setRegion('');setItems([]);setSelected(null);setStatus('이름을 입력해 검색하세요.');setUpdated('')}}>역대 의원 검색</button></div>
 <div className="am-dashboard">
 <aside className="am-filters panel"><div className="am-filter-title"><h3>검색 필터</h3><button onClick={()=>{setQuery('');setSubmitted('');setParty('');setRegion('');setHistorical(false);void load()}}>초기화</button></div>
 <form onSubmit={e=>{e.preventDefault();const q=query.trim().replace(/\s*(대통령|국회의원)\s*$/,'').trim();if(q){setHistorical(true);setParty('');setRegion('');setSubmitted(q);void load(true,q)}}}><label htmlFor="am-name">인물 이름</label><input id="am-name" placeholder="이름을 입력하세요" value={query} maxLength={50} onChange={e=>setQuery(e.target.value)}/><button type="submit" disabled={busy||!query.trim()}>전체 인물 검색</button><p className="am-note">입력하면 현직 목록을 필터링합니다. 검색 버튼 또는 Enter로 역대 의원 및 대통령을 함께 조회합니다.</p></form>
 {!historical&&<><label htmlFor="am-region">지역</label><select id="am-region" value={region} onChange={e=>setRegion(e.target.value)}><option value="">모든 지역</option>{regions.map(r=><option key={r}>{r}</option>)}</select><label htmlFor="am-party">정당</label><select id="am-party" value={party} onChange={e=>setParty(e.target.value)}><option value="">모든 정당</option>{groups.map(g=><option key={g.name} value={g.name}>{g.name} ({g.count})</option>)}</select><p className="am-note">조건을 변경하면 바로 반영됩니다.</p><button disabled={busy} onClick={()=>void load()}>명단 다시 조회</button></>}
 </aside><div className="am-results">
 <div className="am-stat-grid"><div className="panel"><span>조회 인물</span><strong>{busy?'—':visible.length.toLocaleString()}<small> 명</small></strong></div><div className="panel"><span>{historical?'조회 범위':'명단 내 정당·소속 구분'}</span><strong>{historical?'역대':busy||!items.length?'—':groups.length}<small>{historical?'':' 개'}</small></strong></div><div className="panel"><span>자료 출처</span><strong className="am-source">열린국회정보</strong></div></div>
 {historical&&submitted&&<Presidents key={submitted} initialQuery={submitted} compact onHistory={name=>{setSubmitted('');setQuery(name);void load(true,name)}}/>}<h3>인물별 공개 기록</h3><p className="am-note">사진 또는 이름을 선택하면 상세 기록이 열립니다.</p>
 {!historical&&<div className="am-controls"><button aria-pressed={!party} onClick={()=>setParty('')}>전체 ({items.length})</button>{groups.map(g=><button key={g.name} aria-pressed={party===g.name} onClick={()=>setParty(g.name)}>{g.name} ({g.count})</button>)}</div>}
 {updated&&<p className="am-note">명단 조회: {new Date(updated).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} (한국시간) · 최대 1시간 캐시</p>}
 <p role="status">{busy?'조회 중…':status||`${visible.length}명 · 가나다순`}</p><div className="am-grid">{visible.map(m=><button type="button" className="am-card" key={m.id} onClick={()=>{setSelected(m);setTab('종합 현황')}}><Photo m={m}/><strong>{m.name}</strong></button>)}</div></div></div>
 {selected&&<dialog ref={dialogRef} className="am-dialog" aria-label={selected.name+" 공개 기록"} onClose={()=>setSelected(null)} onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}><article className="am-detail"><div className="am-dialog-close"><button onClick={()=>dialogRef.current?.close()} aria-label="상세정보 닫기">✕</button></div><header className="am-profile"><Photo key={selected.id} m={selected}/><div><h3>{selected.name}</h3><p>{historical?'역대 의원 정보':'현직 의원 정보'}</p></div></header><div className="am-controls">{['종합 현황','기본정보','발의 법률안','표결 기록','출결현황'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==='종합 현황'&&<MemberSummary key={selected.id} name={selected.name}/>}
 {tab==='기본정보'&&<><div className="am-facts"><div><span>당선 횟수</span><strong>{selected.elected||'미제공'}</strong></div><div><span>선거 유형</span><strong>{selected.districtType||'미제공'}</strong></div></div><dl>{[['소속 정당',selected.party],['지역구',selected.district],['선거 유형',selected.districtType],['위원회',selected.committee],['당선 대수',selected.terms],['당선 횟수',selected.elected],['공개 약력',selected.career]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'미제공'}</dd></div>)}</dl></>}
 {tab==='발의 법률안'&&<MemberBills key={selected.id} name={selected.name}/>}{tab==='표결 기록'&&<MemberVotes key={selected.id} name={selected.name} memberId={historical?undefined:selected.id}/>}{tab==='출결현황'&&<p>자동 연동 준비 중 · <a href="https://open.assembly.go.kr/" target="_blank" rel="noreferrer">공식 자료 조회</a></p>}<p className="am-note">공식 공개 기록만 표시합니다. 출결·공약·재산 등 미연동 자료는 평가하지 않습니다.</p></article></dialog>}
 <p className="am-note"><a href="https://open.assembly.go.kr/" target="_blank" rel="noreferrer">출처: 열린국회정보 · 국회사무처</a></p></>}</section>
}
