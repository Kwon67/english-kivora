'use client'
import AudioButton from '@/components/ui/AudioButton'
import type { PracticeRecord, PracticeUnit } from '../lib/practicePath'
export default function PracticeExtension({unit,record,update}:{unit:PracticeUnit;record:PracticeRecord;update:(patch:Partial<PracticeRecord>)=>void}) {
 const transfer=record.transfer
 return <>
  {unit.turns.map((turn,index)=>{const locked=index===0?!record.interaction.trim():!record.dialogue[index-1].trim();return <fieldset key={turn} className="gm-practice-card gm-practice-dialogue" disabled={locked}>
   <legend className="gm-prompt-label">Conversa · réplica {index+2}</legend>
   <blockquote lang="en" className="gm-today-passage">{turn}</blockquote>
   <div className="gm-today-lines"><AudioButton className="gm-audio" fallbackText={turn} voice="lauren" label="Ouvir réplica" /></div>
   <div className="gm-field-group"><label className="gm-label" htmlFor={`dialogue-${index}`}>Sua resposta à réplica {index+2}</label><textarea id={`dialogue-${index}`} aria-describedby={`dialogue-note-${index}`} rows={4} lang="en" className="gm-field" maxLength={6000} value={record.dialogue[index]} onChange={e=>{const dialogue=[...record.dialogue];dialogue[index]=e.target.value;update({dialogue})}}/>
   <p id={`dialogue-note-${index}`} className="gm-note">{locked?"Responda à réplica anterior para continuar.":"Responda em inglês, considerando a nova mensagem."}</p></div>
  </fieldset>})}
  <section aria-labelledby="transfer-title" className="gm-practice-card">
   <p className="gm-prompt-label">Leve para uma nova situação</p>
   <h2 id="transfer-title" className="gm-today-h2">Aplicar em <em>outro contexto</em></h2>
   <p className="gm-today-copy">{unit.transfer.domain} · primeira leitura desta tentativa. Responda antes de consultar o apoio. O registro descreve sua prática; não comprova desempenho independente.</p>
   <blockquote lang="en" className="gm-today-passage">{unit.transfer.text}</blockquote>
   <div className="gm-today-lines"><AudioButton className="gm-audio" fallbackText={unit.transfer.text} voice="siren" label="Ouvir novo contexto" /></div>
   <fieldset className="gm-choices" disabled={transfer.firstChoice!==null}><legend>{unit.transfer.question}</legend>{unit.transfer.choices.map((choice,index)=><label className="gm-choice" key={choice}><input type="radio" name={`transfer-${unit.lesson.id}`} checked={transfer.firstChoice===index} onChange={()=>update({transfer:{...transfer,firstChoice:index}})}/><span className="gm-choice-key" aria-hidden="true">{String.fromCharCode(65+index)}</span><span>{choice}</span></label>)}</fieldset>
   {transfer.firstChoice!==null&&<div role="status" className="gm-today-feedback" data-tone={transfer.firstChoice===unit.transfer.answer?'ok':'check'}><p>{transfer.firstChoice===unit.transfer.answer?'Compreensão conferida.':'Reveja o sentido antes de fazer uma nova tentativa.'}</p><p>{unit.transfer.explanation}</p></div>}
   <details className="gm-fold" onToggle={e=>{if(e.currentTarget.open&&!transfer.supportUsed)update({transfer:{...transfer,supportUsed:true}})}}><summary>Consultar apoio da transferência</summary><p>{unit.transfer.explanation}</p><p>Separe fatos, condições e o que ainda precisa perguntar. O uso deste apoio fica registrado.</p></details>
   <div className="gm-field-group"><label className="gm-label" htmlFor="transfer-response">Sua resposta no novo contexto</label><p id="transfer-note" className="gm-note">{unit.transfer.prompt}</p><textarea id="transfer-response" aria-describedby="transfer-note" rows={4} lang="en" className="gm-field" maxLength={6000} value={transfer.response} onChange={e=>update({transfer:{...transfer,response:e.target.value}})}/></div>
   <ul className="gm-practice-criteria">{unit.transfer.criteria.map(criterion=><li key={criterion}>{criterion}</li>)}</ul>
   <div className="gm-checks"><label className="gm-check"><input type="checkbox" checked={transfer.checked} onChange={e=>update({transfer:{...transfer,checked:e.target.checked}})}/><span>Conferi minha resposta no novo contexto pelos dois critérios.</span></label></div>
   {transfer.firstChoice!==null&&transfer.firstChoice!==unit.transfer.answer&&<button type="button" className="gm-link" onClick={()=>update({transfer:{...transfer,firstChoice:null,checked:false,attempts:Math.min(1000,transfer.attempts+1),supportUsed:true}})}>Retomar compreensão do novo contexto</button>}
   <p className="gm-note">Tentativa {transfer.attempts}{transfer.supportUsed?' · apoio consultado ou compreensão retomada':''}. As respostas abertas recebem apenas sua autoavaliação.</p>
  </section>
 </>
}
