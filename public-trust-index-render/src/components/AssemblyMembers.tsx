import MemberVotes from './MemberVotes'
import MemberBills from './MemberBills'
import { useState } from 'react'
import { api } from '../lib/api'
type Member = {id:string; name:string; party:string; district:string; districtType:string; committee:string; terms:string; elected:string; photo:string; career:string}
export default function AssemblyMembers(){
 const [query,setQuery]=useState(''); const [items,setItems]=useState<Member[]>([]); const [status,setStatus]=useState(''); const [busy,setBusy]=useState(false)
 return <section id="real-member-search" className="panel" style={{padding:24,margin:'20px 0',scrollMarginTop:90}}>
 <h2>실제 국회의원 검색</h2><p>열린국회정보 공식 인적사항 · 현직 및 역대 의원 정보 · 가상 지표와 별개입니다.</p>
 <form style={{display:'flex',gap:8,flexWrap:'wrap',margin:'16px 0'}} onSubmit={async e=>{e.preventDefault(); if(!query.trim())return; setBusy(true);setItems([]);setStatus('');try{const res=await api('assembly-members?query='+encodeURIComponent(query.trim()));const data=await res.json();if(!res.ok)throw new Error(typeof data.detail==='string'?data.detail:'검색 실패');setItems(data.items);setStatus(data.items.length?`${data.items.length}명 조회`:'검색 결과 없음')}catch(e){setStatus(e instanceof Error?e.message:'검색 실패')}finally{setBusy(false)}}}>
 <input aria-label="실제 의원 이름" placeholder="국회의원 이름 입력" value={query} maxLength={50} onChange={e=>setQuery(e.target.value)} style={{padding:12,border:'1px solid #aab7cb',borderRadius:8,flex:1}}/><button disabled={busy||!query.trim()} style={{background:'#17365d',color:'white',padding:'10px 24px',borderRadius:8}}>{busy?'검색 중…':'검색'}</button></form>
 <p role="status">{status}</p><div className="people-grid">{items.map((m,i)=><article className="panel" style={{padding:16}} key={m.id+'-'+i}>{/^https:\/\//i.test(m.photo)&&<img src={m.photo} alt={m.name} loading="lazy" style={{width:76,height:96,objectFit:'cover'}}/>}<h3>{m.name}</h3><p>정당: {m.party||'정보 없음'}</p><p>선거구: {m.district||'정보 없음'} {m.districtType}</p><p>위원회: {m.committee||'정보 없음'}</p><p>당선 대수: {m.terms||'정보 없음'}</p>{m.career&&<details><summary>공개 약력</summary><p style={{whiteSpace:'pre-wrap'}}>{m.career}</p></details>}<MemberBills name={m.name}/><MemberVotes name={m.name} memberId={m.id}/></article>)}</div><p><a href="https://open.assembly.go.kr/" target="_blank" rel="noreferrer">출처: 열린국회정보</a></p></section>
}
