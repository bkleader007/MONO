'use client'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useState,useRef,useEffect} from 'react'
import {ArrowLeft,ArrowUp,Reply,Ellipsis,Heart,ThumbsUp,Laugh,Frown,Copy,Bookmark,Maximize2,Minimize2,X,Check,CheckCheck} from 'lucide-react'
import {checkText} from '../../lib/safety'
import {gesture} from '../../lib/gesture'
import {eventRequest,Portrait,State,safe,type Contact} from './Activity'
import {useExpiry,type FeedNote} from './Notes'
import {useReceipts} from './Receipts'

function Wow(){
 return <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeLinecap="round" aria-hidden="true">
  <circle cx="12" cy="12" r="10"/><path d="M8.5 9v1M15.5 9v1"/><ellipse cx="12" cy="15.5" rx="2.2" ry="2.6"/>
 </svg>
}
const marks={heart:Heart,like:ThumbsUp,laugh:Laugh,wow:Wow,sad:Frown}
const names={heart:'Love',like:'Agree',laugh:'Laugh',wow:'Wow',sad:'Sad'}
type Mark=keyof typeof marks
type Quote={rid:string,own:boolean,body:string,note?:boolean,expires?:number}
function Preview({q,label}:{q:Quote,label:string}){
 const expired=useExpiry(q.expires)
 if(q.note&&(expired||!q.body))return <blockquote>Note expired</blockquote>
 return <blockquote><b>{q.own?'You':label}{q.note?' / Note':''}</b> {safe(q.body)}</blockquote>
}
type Row=Quote&{mid:string,sent_at:string,seen?:string,delivered?:string,mine?:Mark,theirs?:Mark,quote?:Quote}
export default function Standard({contact,rows,noteId,note,self,owner}:{owner:string,self:{name:string,photo?:string},contact:Contact,rows:Row[],noteId?:string,note?:FeedNote}){
 const router=useRouter()
 const [draft,set]=useState('')
 const [pending,show]=useState<Row>()
 const [busy,saving]=useState(false)
 const [failed,fail]=useState(false)
 const [error,report]=useState('')
 const [quote,reply]=useState<Quote>()
 const expired=useExpiry(note?.expires)
 const invalid=!!noteId&&(!note||expired)
 function clearNote(){
  if(noteId)router.replace('/chats?with='+contact.ref)
 }
 useEffect(()=>{
  if(!noteId){reply(old=>old?.note?undefined:old);return}
  show(old=>old?.quote?.note&&old.quote.rid!==noteId?undefined:old)
  fail(false)
  if(note&&!expired){
   reply({rid:note.id,body:note.body,own:false,note:true,expires:note.expires})
   input.current?.focus()
  }else reply(undefined)
 },[noteId,note?.id,expired])
 const actions=useRef<HTMLDialogElement>(null)
 const [focus,expand]=useState(false)
 const [saved,save]=useState<string[]>([])
 const storage='mono:saved:'+owner+':'+contact.ref
 useEffect(()=>{
  try{const ids=JSON.parse(localStorage.getItem(storage)||'[]');if(Array.isArray(ids))save(ids)}catch{}
 },[storage])
 function bookmark(id:string){
  const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id]
  try{localStorage.setItem(storage,JSON.stringify(next));save(next)}
  catch{report('Browser storage unavailable.')}
  actions.current?.close()
 }
 const [palette,pick]=useState('')
 const [older,prepend]=useState<Row[]>([])
 const [more,allow]=useState(true)
 const [loading,load]=useState(false)
 const area=useRef<HTMLElement>(null)
 const input=useRef<HTMLInputElement>(null)
 const touch=useRef({x:0,y:0})
 const typing=useRef(0)
 const pinned=useRef(true)
 const check=checkText(draft,'chat')
 const extra=pending&&!rows.some(r=>r.own&&r.mid===pending.mid)
 const history=[...older.filter(o=>!rows.some(r=>r.rid===o.rid)),...rows]
 const list=extra?[...history,pending]:history
 const selected=list.find(r=>r.rid===palette)
 const last=list.at(-1)?.mid
 const unread=history.filter(r=>!r.own&&!r.seen).map(r=>r.rid).join(',')
 useReceipts(area,contact.ref,unread)
 useEffect(()=>{
  const el=area.current
  if(el&&pinned.current)el.scrollTop=el.scrollHeight
 },[last])
 async function earlier(){
  if(loading)return
  load(true)
  try{
   const batch=await eventRequest<Row[]>('read',contact.ref,{before:history[0].rid})
   allow(batch.length===50)
   prepend(old=>[...batch,...old])
  }catch{report('Could not load older messages.')}
  finally{load(false)}
 }
 async function send(){
  if(busy||invalid||(noteId&&quote?.rid!==noteId)||check.level!=='pass')return
  const mid=failed&&pending?pending.mid:crypto.randomUUID()
  const msg=failed&&pending?pending:{mid,rid:mid,body:draft,sent_at:new Date().toISOString(),own:true,quote}
  pinned.current=true
  show(msg);saving(true);fail(false);report('');pick('')
  try{
   const result=await eventRequest<Row[]>('send',contact.ref,{mid,body:msg.body,reply:msg.quote?.note?undefined:msg.quote?.rid,note:msg.quote?.note?msg.quote.rid:undefined})
   show(result.find(r=>r.own&&r.mid===mid))
   set('');reply(undefined);if(noteId)router.replace('/chats?with='+contact.ref);else router.refresh()
  }catch{fail(true)}
  finally{saving(false);input.current?.focus()}
 }
 function start(r:Row){
  if(busy||failed)return
  clearNote();reply(r);pick('');input.current?.focus()
 }
 async function react(r:Row,mark:Mark){
  pick('');report('')
  const next=r.mine===mark?'':mark
  try{
   await eventRequest('react',contact.ref,{id:r.rid,mark:next})
   prepend(old=>old.map(o=>o.rid===r.rid?{...o,mine:next||undefined}:o))
   router.refresh()
  }catch{report('Reaction not saved. Try again.')}
 }
 function preview(q:Quote){
  return <Preview q={q} label={contact.label}/>
 }
 return <>
  <header className="threadTop"><Link href="/chats" aria-label="Back to chats"><ArrowLeft/></Link>
   <Link href={'/chats?profile='+contact.ref}><Portrait name={contact.label} photo={contact.portrait}/>
    <span><b>{contact.label}</b><State full id={contact.ref}/></span></Link>
   <button className="wideFocus" aria-label="Focus mode" aria-pressed={focus} onClick={()=>expand(!focus)}>{focus?<Minimize2/>:<Maximize2/>}</button></header>
  <div className="mode">Connected contacts only · Messages are readable by the server.</div>
  <section ref={area} className="standard" aria-label="Conversation" onScroll={e=>{
   const el=e.currentTarget;pinned.current=el.scrollHeight-el.scrollTop-el.clientHeight<72
  }} onKeyDown={e=>{if(e.key==='Escape')pick('')}}>
   {more&&rows.length===50&&<button disabled={loading} onClick={earlier}>{loading?'Loading…':'Earlier messages'}</button>}
   {!list.length&&<div className="first"><h2>{contact.label}</h2><p>Start a conversation with @{contact.handle}</p></div>}
   {list.map((r,index)=>{
    const state=r===pending&&busy?'Sending…':r===pending&&failed?'Unconfirmed':r.seen?'Seen':r.delivered?'Delivered':'Sent'
    const date=new Date(r.sent_at)
    const first=!index||date.toDateString()!==new Date(list[index-1].sent_at).toDateString()
    return <div className="moment" key={String(r.own)+r.mid}>
     {first&&<small suppressHydrationWarning className="dayLabel">{date.toDateString()===new Date().toDateString()?'TODAY':date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}).toUpperCase()}</small>}
     <div className="entry message" data-incoming={!r.own&&!r.seen?r.rid:undefined}
     onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}}
     onTouchEnd={e=>{const t=e.changedTouches[0];if(r!==pending&&gesture(t.clientX-touch.current.x,t.clientY-touch.current.y)==='reply')start(r)}}>
     <Portrait name={r.own?self.name:contact.label} photo={r.own?self.photo:contact.portrait}/>
     <div className="entryBody">
      <div className="by"><b>{r.own?'You':contact.label}</b>
       <small suppressHydrationWarning>{date.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</small>
       {saved.includes(r.rid)&&<Bookmark className="flag" aria-label="Saved on this browser"/>}
       {r.own&&<small className="delivery" aria-label={state} title={state}>{state==='Sent'?<Check/>:r.delivered?<CheckCheck/>:null}{state}</small>}
      </div>
      {r.quote&&preview(r.quote)}
      <p>{safe(r.body)}</p>
      {(r.mine||r.theirs)&&<div className="chips">{(Object.keys(marks) as Mark[]).map(k=>{
       const count=Number(r.mine===k)+Number(r.theirs===k)
       const Icon=marks[k]
       return count?<button className="reaction" key={k} aria-pressed={r.mine===k} aria-label={(r.mine===k?'Remove ':'')+names[k]+' '+count} onClick={()=>react(r,k)}><Icon/>{count}</button>:null
      })}</div>}
     </div>
     {r!==pending&&<div className="tools">
      <button aria-label="Reply" disabled={busy||failed} onClick={()=>start(r)}><Reply/></button>
      <button aria-label="Message actions" onClick={()=>{pick(r.rid);actions.current?.showModal()}}><Ellipsis/></button>
     </div>}
    </div></div>
   })}</section>
  <dialog className="actionSheet" aria-label="Message actions" ref={actions} onClose={()=>pick('')} onClick={e=>{if(e.target===actions.current)actions.current.close()}}>
   <div><header><b>Message actions</b><button aria-label="Close" onClick={()=>actions.current?.close()}><X/></button></header>
   {selected&&<>
    <blockquote>{safe(selected.body)}</blockquote>
    <div className="emotes">{(Object.keys(marks) as Mark[]).map(k=>{
     const Icon=marks[k]
     return <button key={k} title={names[k]} aria-label={names[k]} aria-pressed={selected.mine===k} onClick={()=>{actions.current?.close();void react(selected,k)}}><Icon/></button>
    })}</div>
    <button className="choice" disabled={busy||failed} onClick={()=>{actions.current?.close();start(selected)}}>Reply<Reply/></button>
    <button className="choice" onClick={async()=>{actions.current?.close();try{await navigator.clipboard.writeText(safe(selected.body))}catch{report('Clipboard unavailable.')}}}>Copy text<Copy/></button>
    <button className="choice" onClick={()=>bookmark(selected.rid)}>{saved.includes(selected.rid)?'Unsave message':'Save on this browser'}<Bookmark/></button>
   </>}</div>
  </dialog>
  <form className="composer" onSubmit={e=>{e.preventDefault();void send()}}>
   {invalid&&<div className="quoteBar"><p>Note expired or unavailable.</p><button type="button" onClick={()=>{router.replace('/chats?with='+contact.ref);show(undefined);fail(false)}}>Dismiss</button></div>}
   {quote&&<div className="quoteBar">{preview(quote)}<button type="button" aria-label="Cancel reply" disabled={busy} onClick={()=>{if(noteId)router.replace('/chats?with='+contact.ref);reply(undefined);if(failed){show(undefined);fail(false)}}}><X/></button></div>}
   <label><input ref={input} placeholder={'Message '+contact.label+'...'} aria-label="Message" maxLength={1500} readOnly={busy} value={busy?'':draft} onChange={e=>{
    if(failed){show(undefined);fail(false)}
    set(e.target.value)
    if(e.target.value.trim()&&Date.now()-typing.current>1800){
     typing.current=Date.now();void eventRequest('typing',contact.ref).catch(()=>{})
    }
   }}/>
    <button className="action" disabled={invalid||!!(noteId&&quote?.rid!==noteId)||busy||check.level!=='pass'} aria-label="Send">{failed?'Retry':<ArrowUp/>}</button></label>
   {failed&&<p role="alert">Send not confirmed. Check your connection and access.</p>}
   {error&&<p role="alert">{error}</p>}
   {draft&&check.reason&&<p>{check.reason}</p>}
  </form>
 </>
}
