/* TELA DE TESTE: ?v=velha|nova&caso=normal|muda|avanca|tarde. Anota onde a bolinha está a cada quadro. */
import '@/app/(dashboard)/home/home.css'
import '@/components/ui/next-step.css'
import Teste from './Teste'
export const dynamic = 'force-dynamic'
const RASTRO = `(function(){var t0=performance.now(),p=[],late=__LATE__;
function f(){var m=document.querySelector('.kd-stop[data-state="now"]'),w=document.querySelector('.kd-walk');if(m&&w){var r=m.getBoundingClientRect(),b=w.getBoundingClientRect(),o=getComputedStyle(w).opacity;p.push([Math.round(performance.now()-t0),o==='0'?-1:Math.round((r.left+r.width/2-b.left)/b.width*1000),Math.round(r.width/44*100)])}
if(performance.now()-t0<6500)requestAnimationFrame(f);else{var back=0,jump=0,out=[],last=null;p.forEach(function(q){if(q[1]<0||q[2]<20){return}if(last!==null){if(q[1]<last-15)back++;if(Math.abs(q[1]-last)>120)jump++}if(!out.length||Math.abs(q[1]-out[out.length-1][1])>=60||q[1]<out[out.length-1][1]-15)out.push(q);last=q[1]});var e=document.createElement('pre');e.id='rastro';e.textContent='VOLTAS='+back+' SALTOS='+jump+' FIM='+last+' :: '+out.map(function(q){return q[0]+'ms:'+q[1]}).join(' ');document.body.appendChild(e)}}
requestAnimationFrame(f);if(late)setTimeout(function(){var e=performance.now()+3200;while(performance.now()<e){}},60)})()`
export default async function P({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const q = await searchParams
  return <div data-kivora-workspace="learning"><div className="gm" style={{ padding: 16 }}>
    <Teste velha={q.v === 'velha'} caso={q.caso ?? 'normal'} />
    <script dangerouslySetInnerHTML={{ __html: RASTRO.replace('__LATE__', String(q.caso === 'tarde')) }} />
  </div></div>
}
