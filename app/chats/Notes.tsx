'use client'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,MessageSquare,Plus,StickyNote,UserPlus,X} from 'lucide-react'
import {checkText} from '../../lib/safety'
import {day} from '../../lib/notes'
import {gesture} from '../../lib/gesture'
import {eventRequest,Portrait,safe} from './Activity'
import './notes.css'

export type FeedNote={id:string,body:string,ref:string,name:string,handle:string,expires:number,own:boolean}

export function useExpiry(deadline:number|undefined){
 const [now,update]=useState(0)
 useEffect(()=>{
  if(!deadline)return
  function tick(){update(Date.now())}
  tick()
  const timer=setTimeout(tick,Math.max(0,deadline-Date.now()+10))
  document.addEventListener('visibilitychange',tick)
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',tick)}
 },[deadline])
 return !!deadline&&now>=deadline
}

export default function Notes({items,rail,photos}:{photos:Record<string,string|undefined>,items:FeedNote[]|null,rail:boolean}){
 const router=useRouter()
 const [mode,open]=useState<'feed'|'write'|'new'>('feed')
 const modal=useRef<HTMLDialogElement>(null)
 const [inline,embed]=useState(false)
 const [now,time]=useState(0)
 const [text,set]=useState('')
 const [busy,pending]=useState(false)
 const [error,report]=useState('')
 const [notice,say]=useState('')
 const attempt=useRef<{id:string,body:string}|null>(null)
 const count=Array.from(text).length
 const check=checkText(text,'note')
 const visible=(items??[]).filter(n=>n.expires>now)
 const nearest=visible.at(-1)?.expires
 function show(next:typeof mode){
  embed(false);open(next);say('')
  if(!modal.current?.open)modal.current?.showModal()
 }
 useEffect(()=>{
  function sync(){time(Date.now())}
  sync()
  const interval=setInterval(sync,30000)
  const timer=nearest?setTimeout(sync,Math.max(0,nearest-Date.now()+10)):undefined
  document.addEventListener('visibilitychange',sync)
  return ()=>{clearTimeout(timer);clearInterval(interval);document.removeEventListener('visibilitychange',sync)}
 },[nearest])
 useEffect(()=>{
  let start:Touch|null=null
  function down(e:TouchEvent){
   start=e.touches.length===1&&(e.target as Element).closest('.standard')?e.touches[0]:null
  }
  function up(e:TouchEvent){
   const t=e.changedTouches[0]
   if(start&&matchMedia('(max-width:767px)').matches&&gesture(t.clientX-start.clientX,t.clientY-start.clientY)==='notes')show('feed')
   start=null
  }
  window.addEventListener('touchstart',down,{passive:true})
  window.addEventListener('touchend',up)
  return ()=>{window.removeEventListener('touchstart',down);window.removeEventListener('touchend',up)}
 },[])
 async function post(){
  if(busy||count>280||check.level!=='pass')return
  pending(true);report('')
  const body=text.trim()
  if(attempt.current?.body!==body)attempt.current={id:crypto.randomUUID(),body}
  try{
   const result=await eventRequest<string>('post',undefined,attempt.current)
   if(result!=='ok'){report(result==='limited'?'Five notes per hour. Try again later.':'Unable to post this note.');return}
   attempt.current=null;set('');open('feed');say('Note posted.');router.refresh()
  }catch{report('Posting not confirmed. Retry to check.')}
  finally{pending(false)}
 }
 const editor=<form className="noteDraft" onSubmit={e=>{e.preventDefault();void post()}}>
     <textarea aria-label="Note text" placeholder="What's on your mind?" value={text} autoFocus readOnly={busy} onChange={e=>{set(e.target.value);report('')}}/>
     <p>Connections only · 24 hours</p>
     {error&&<p role="alert">{error}</p>}
     {text&&check.reason&&<p>{check.reason}</p>}
     <div className="noteBy"><small>{count} / 280</small><button type="button" disabled={busy} onClick={()=>{open('feed');report('')}}>Cancel</button><button className="action" disabled={busy||count>280||check.level!=='pass'}>{busy?'Posting…':'Post'}</button></div>
    </form>
 const title=<><h2>Notes</h2><small>24 H</small><button className="action" aria-label="Write a note" onClick={()=>{embed(!modal.current?.open);say('');open('write')}}><Plus/></button></>
 const feed=<>
  {notice&&<p role="status">{notice}</p>}
  {!items?<button onClick={()=>router.refresh()}>Unable to load notes. Retry</button>:!visible.length&&mode!=='write'&&<div className="emptyNotes"><div className="paper"><StickyNote/></div><h2>No notes yet</h2><p>Share a thought with your connections for 24 hours.</p><button onClick={()=>{embed(!modal.current?.open);open('write')}}><Plus/> Write the first note</button></div>}
  {visible.map(n=>{
   const remaining=now?Math.min(day,n.expires-now):day
   const content=<><div className="noteBy"><Portrait name={n.name} photo={photos[n.ref]}/><b>{n.own?'You':n.name}</b><small>{remaining>=3600000?Math.ceil(remaining/3600000)+'h':Math.ceil(remaining/60000)+'m'} left</small></div>
    <p>{safe(n.body)}</p>
    {!n.own&&<div className="noteFoot"><ArrowUpRight/> Reply in chat</div>}
    <i style={{transform:'scaleX('+remaining/day+')'}}/></>
   return n.own?<div className="feedCard" key={n.id}>{content}</div>:<Link className="feedCard" key={n.id} prefetch={false} onClick={()=>modal.current?.close()} href={'/chats?with='+n.ref+'&note='+n.id}>{content}</Link>
  })}
 </>
 return <>
  {rail&&<aside className="notesRail"><header>{title}</header><section>{mode==='write'&&inline&&editor}{feed}</section></aside>}
  <nav className="floatDock" aria-label="Main"><Link href="/chats"><MessageSquare/>Chats</Link>
   <button onClick={()=>show('feed')}><StickyNote/>Notes</button>
   <button onClick={()=>show('new')}><Plus/>New</button></nav>
  <button className="openNotes" aria-label="Open notes" onClick={()=>show('feed')}><StickyNote/></button>
  <dialog className="noteSheet" aria-label="Notes" ref={modal} onClose={()=>{open('feed');say('')}}>
   <header>{mode==='new'?<h2>New</h2>:title}<button aria-label="Close notes" onClick={()=>modal.current?.close()}><X/></button></header>
   {mode==='new'?<section><button className="hubBtn" onClick={()=>show('write')}><StickyNote/>Write a note</button><Link className="hubBtn" href="/people"><UserPlus/>New connection</Link></section>:
    <section>{mode==='write'&&!inline&&editor}{feed}</section>}
  </dialog>
 </>
}
