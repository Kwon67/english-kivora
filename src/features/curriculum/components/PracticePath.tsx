'use client'
import Display from '@/components/ui/Display'
import AudioButton from '@/components/ui/AudioButton'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { type CefrLevel } from '@/features/cefr/lib/cefrLevels'
import { SKILL_LABELS } from '@/features/study/lib/communicativeCurriculum'
import { focusStudyStep } from '@/features/study/lib/focusStudyStep'
import { portfolioReadiness } from '../lib/portfolioReadiness'
import PracticeExtension from './PracticeExtension'
import PracticeSequence from './PracticeSequence'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import TodaySession from '@/features/study/components/TodaySession'
import { PRACTICE_UNITS, canStartUnit, emptyPracticeRecord, practiceStatus, restorePracticeRecords, practiceStorageKey, type PracticeRecords, type PracticeRecord } from '../lib/practicePath'
export default function PracticePath({userId,packs,packsUnavailable=false,initialUnit}:{userId:string;packs:{id:string;name:string}[];packsUnavailable?:boolean;initialUnit?:string}) {
 const storageKey=practiceStorageKey(userId)
 const [records,setRecords]=useState<PracticeRecords>({})
 const [ready,setReady]=useState(false),[storageFailed,setStorageFailed]=useState(false)
 const [level,setLevel]=useState<CefrLevel>(PRACTICE_UNITS.find(item=>item.lesson.id===initialUnit)?.level??'A1'),[selected,setSelected]=useState<string|null>(null),[followup,setFollowup]=useState(false)
 const followupHeading=useRef<HTMLHeadingElement>(null), sequenceHeading=useRef<HTMLHeadingElement>(null)
 const [message,setMessage]=useState(''),[attempt,setAttempt]=useState(0)
 useEffect(()=>{try{const restored=restorePracticeRecords(localStorage.getItem(storageKey));setRecords(restored);const target=PRACTICE_UNITS.find(item=>item.lesson.id===initialUnit);if(target&&canStartUnit(target,restored))setSelected(target.lesson.id)}catch{setStorageFailed(true)}setReady(true)},[storageKey,initialUnit])
 useEffect(()=>{if(!ready)return;try{localStorage.setItem(storageKey,JSON.stringify({version:2,records}));setStorageFailed(false)}catch{setStorageFailed(true)}},[records,ready,storageKey])
 useEffect(()=>{const target=followup?followupHeading.current:!selected?sequenceHeading.current:null;if(ready&&target)focusStudyStep(target)},[selected,followup,ready])
 const unit=PRACTICE_UNITS.find(item=>item.lesson.id===selected)
 const record=unit?(records[unit.lesson.id]??emptyPracticeRecord()):emptyPracticeRecord()
 function update(patch:Partial<PracticeRecord>){if(!unit)return;setRecords(current=>({...current,[unit.lesson.id]:{...(current[unit.lesson.id]??emptyPracticeRecord()),...patch,completedAt:null}}));setMessage('')}
 function open(id:string){setSelected(id);setFollowup(false);setMessage('')}
 function exportPortfolio(){
  const selectedUnits=PRACTICE_UNITS.filter(item=>item.level===level)
  const payload={format:2,level,createdAt:new Date().toISOString(),assessment:'practice_and_self_review_only',readiness:portfolioReadiness(level,records),units:selectedUnits.map(item=>({id:item.lesson.id,title:item.lesson.title,objectives:item.objectives,turns:[item.turn,...item.turns],transferTask:item.transfer,record:records[item.lesson.id]??null}))}
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
  const anchor=document.createElement('a');anchor.href=url;anchor.download=`kivora-pratica-${level}.json`;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),0)
 }
 return <div className="gm gm-practice" data-granola="practice">
  {!unit?<header><p className="gm-eyebrow">Faixa {level} · três situações</p><Display ref={sequenceHeading} tabIndex={-1}>Prática por <em>competências.</em></Display><p className="gm-sub">Leia, escreva, converse e aplique o que aprendeu em três situações por faixa.</p></header>
   :<button type="button" className="gm-back" onClick={()=>{setSelected(null);setFollowup(false)}}><ArrowLeft size={16} aria-hidden="true" />Voltar à sequência</button>}
  {storageFailed&&<p role="alert" className="product-error">Não foi possível guardar o progresso neste navegador. Copie suas respostas antes de sair.</p>}
  {!unit?<PracticeSequence level={level} records={records} ready={ready} onLevelChange={setLevel} onOpen={open} onExport={exportPortfolio}/>:<>
   {!followup?<TodaySession key={`${unit.lesson.id}:${attempt}`} userId={`${userId}:competency`} level={unit.level} lesson={unit.lesson} eyebrow={`Competências · ${unit.level}`} initialDraft={record.today} onComplete={today=>update({today})} completion={<div className="gm-today-next"><button type="button" className="g-pill" onClick={()=>setFollowup(true)}>Responder e transmitir<ArrowRight size={18} aria-hidden="true" /></button></div>}/>
   :<section className="gm-practice-followup" aria-labelledby="followup-title">
    <header><p className="gm-eyebrow">Competências · {unit.level} · {unit.lesson.title}</p><Display className="gm-display--md" id="followup-title" ref={followupHeading} tabIndex={-1}>Responder e transmitir</Display><p className="gm-sub">Continue a conversa por escrito. Suas respostas ficam salvas neste navegador.</p></header>
    <div className="gm-practice-card">
     <p className="gm-prompt-label">Conversa · réplica 1</p>
     <p className="gm-today-copy">Agora o interlocutor escreve:</p>
     <blockquote lang="en" className="gm-today-passage">{unit.turn}</blockquote>
     <div className="gm-today-lines"><AudioButton className="gm-audio" fallbackText={unit.turn} voice="lauren" label="Ouvir interlocutor" /></div>
     <div className="gm-field-group"><label className="gm-label" htmlFor="interaction-response">Sua resposta ao interlocutor</label><p id="interaction-note" className="gm-note">{unit.interaction}</p><textarea className="gm-field" id="interaction-response" aria-describedby="interaction-note" rows={4} lang="en" maxLength={6000} value={record.interaction} onChange={e=>update({interaction:e.target.value})}/></div>
    </div>
    <PracticeExtension unit={unit} record={record} update={update}/>
    <section className="gm-practice-card" aria-labelledby="mediation-title">
     <p className="gm-prompt-label">Explicar para alguém</p>
     <h2 id="mediation-title" className="gm-today-h2">Compartilhe o <em>essencial.</em></h2>
     <div className="gm-field-group"><label className="gm-label" htmlFor="mediation-response">Sua explicação para outra pessoa</label><p id="mediation-note" className="gm-note">{unit.mediation}</p><textarea className="gm-field" id="mediation-response" aria-describedby="mediation-note" rows={4} lang="en" maxLength={6000} value={record.mediation} onChange={e=>update({mediation:e.target.value})}/></div>
     <fieldset className="gm-checks"><legend>Confira sua versão; deixe desmarcado o que precisa retomar.</legend>{unit.checks.map((criterion,index)=><label className="gm-check" key={criterion}><input type="checkbox" checked={record.checks[index]} onChange={e=>{const checks:[boolean,boolean]=[...record.checks];checks[index]=e.target.checked;update({checks})}}/><span>{criterion}</span></label>)}</fieldset>
    </section>
    <section className="gm-practice-card" aria-labelledby="register-title">
     <h2 id="register-title" className="gm-today-h2">Revise e registre <em>sua prática.</em></h2>
     <p className="gm-today-copy">Os critérios marcados são sua autoavaliação. Você pode voltar e ajustar suas respostas.</p>
     <div className="gm-actions"><button type="button" className="g-pill" disabled={!ready} onClick={()=>{const status=practiceStatus(unit,record);if(status==='ready'||status==='completed'){setRecords(current=>({...current,[unit.lesson.id]:{...record,completedAt:new Date().toISOString()}}));setMessage('Prática registrada. Você pode continuar a sequência.')}else setMessage(status==='needs_recovery'?'Retome a compreensão ou os critérios ainda não atendidos. Sua escrita foi preservada.':'Conclua a prática e preencha as respostas, confira a compreensão do novo contexto e revise os critérios antes de registrar.')}}>Registrar esta prática<ArrowRight size={18} aria-hidden="true" /></button></div>
     {message&&<p role="status" className="gm-today-feedback gm-practice-message">{message}</p>}
     <div className="gm-inline-links">
      <button type="button" className="gm-link" onClick={()=>setFollowup(false)}>Rever texto e critérios de produção</button>
      {practiceStatus(unit,record)==='needs_recovery'&&<button type="button" className="gm-link" onClick={()=>{try{localStorage.removeItem(`kivora-today-v1:${userId}:competency:${unit.lesson.id}`)}catch{setStorageFailed(true)}update({today:null});setAttempt(value=>value+1);setFollowup(false)}}>Nova tentativa de compreensão</button>}
     </div>
     {practiceStatus(unit,record)==='completed'&&<div className="gm-actions"><button type="button" className="g-pill" onClick={()=>setSelected(null)}>Voltar e continuar</button></div>}
    </section>
   </section>}
   <details className="gm-fold"><summary>Competências, critérios e apoio</summary><dl className="gm-defs">{unit.objectives.map(objective=><div key={objective.id}><dt>{SKILL_LABELS[objective.skill]}</dt><dd>{objective.task}<small>{objective.criteria.join(' ')}</small></dd></div>)}</dl><p>Para continuar: concluir leitura e revisão, responder às três réplicas, mediar as informações, aplicar em novo contexto e conferir os critérios. Uma escolha inicial incorreta pede nova tentativa depois de rever a explicação. Marcar critérios é autoavaliação, não correção automática.</p><p>Pré-requisito: {unit.prerequisites.length?'prática anterior desta sequência':'entrada livre nesta faixa; confira se compreende o contexto com o apoio disponível'}.</p>{packsUnavailable&&<p role="status">As coleções de apoio estão indisponíveis. A situação continua acessível.</p>}<div className="gm-inline-links">{unit.packIds.map(id=>{const pack=packs.find(item=>item.id===id);return pack?<Link className="gm-link" href={`/explore/pack/${pack.id}`} key={id}>Rever vocabulário: {pack.name}</Link>:null})}<Link className="gm-link" href="/library">Rever minha coleção</Link></div></details>
  </>}
  <p className="gm-note gm-practice-storage">Seu progresso fica neste navegador, separado por usuário. A conversa é uma simulação escrita, com três réplicas; interação real e revisão docente continuam necessárias. Os níveis são alvos editoriais, sem certificação de proficiência.</p>
 </div>
}
