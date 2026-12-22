'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowUp,Search,Reply,NotebookText,X,Plus,MessageSquare} from 'lucide-react'
import {active,canPost,day,type Note} from '../lib/notes'
import {gesture} from '../lib/gesture'
import {checkText} from '../lib/safety'
import {Heart,ThumbsUp,Smile,Flame,Bookmark,Copy,Ellipsis,Command,ArrowUpRight} from 'lucide-react'
const reactions=[['Love',Heart],['Agree',ThumbsUp],['Smile',Smile],['Fire',Flame]] as const
const bios=['Here for the quiet conversations.','Street photography and old film cameras.','Documentary filmmaker in Dhaka.','Poetry, coffee and small moments.','Always reading something.','Collecting places and stories.','Life through a 35mm lens.']
import {ChevronRight,Check,Maximize2,Minimize2} from 'lucide-react'

const names=['You','Mira Sen','Arif Khan','Noor Ali','Jin Park','Zara Noor','Eli Ray']
const snippets=['','Let’s meet by the bookshop.','Sent the final cut.','Coffee tomorrow?','That light was unreal.','Just landed!','I’ll bring the camera.']
const thoughts=['','The city feels different when you walk home without headphones.','Working on a tiny film about the last train out of Dhaka.','আজ একটু ধীরে চলি।','Any good books for a rainy weekend?']
type Quote={text:string,expires?:number}
type Message={who:number,text:string,time:string,quote?:Quote}
function Avatar({id}:{id:number}){
 return <span aria-hidden className={'avatar a'+id}><i>{names[id].split(' ').map(s=>s[0]).join('')}</i></span>
}
export default function Home(){
 const start=useRef<{x:number,y:number,index?:string}|null>(null)
 const profile=useRef<HTMLDialogElement>(null)
 const palette=useRef<HTMLDialogElement>(null)
 const actions=useRef<HTMLDialogElement>(null)
 const [person,inspect]=useState(0)
 const [query,ask]=useState('')
 const [selected,select]=useState(0)
 const [target,choose]=useState(0)
 const [marks,mark]=useState<Record<string,number>>({})
 const [saved,save]=useState<string[]>([])
 const [notice,notify]=useState('')
 const [bookmarks,showSaved]=useState(false)
 function showProfile(id:number){inspect(id);profile.current?.showModal()}
 function commands(onlySaved=false){
   ask('');select(0);showSaved(onlySaved);palette.current?.showModal()
   requestAnimationFrame(()=>palette.current?.querySelector('input')?.focus())
 }
 useEffect(()=>{
   if(!notice)return
   const timer=setTimeout(()=>notify(''),2200)
   return ()=>clearTimeout(timer)
 },[notice])
 const [status,setStatus]=useState('Open to talk')
 const [focus,setFocus]=useState(false)
 const [chat,setChat]=useState(1)
 const [view,setView]=useState('list')
 const [filter,search]=useState('')
 const [drafts,write]=useState<Record<number,string>>({})
 const [quote,reply]=useState<Quote>()
 const [now,tick]=useState(0)
 const [notes,publish]=useState<Note[]>([])
 const [editing,edit]=useState(false)
 const [text,setText]=useState('')
 const [threads,setThreads]=useState<Record<number,Message[]>>(()=>Object.fromEntries(names.map((_,i)=>[i,[
 ...(i===1?[
 {who:1,text:'Are we still doing the photo walk tonight?',time:'17:32'},
 {who:0,text:'Definitely. I found a quiet street near the river.',time:'17:34'},
 {who:1,text:'Perfect. I have two rolls of black and white film left.',time:'17:36'},
 {who:0,text:'Save one for the blue hour. Where should we start?',time:'17:39'}
 ]:[]),{who:i,text:snippets[i],time:'17:42'}]])))
 const input=useRef<HTMLInputElement>(null), find=useRef<HTMLInputElement>(null)
 const end=useRef<HTMLDivElement>(null)
 const draft=drafts[chat]||''
 const chatCheck=checkText(draft,'chat')
 const noteCheck=checkText(text,'note')
 function open(id:number,q?:Quote){
   setChat(id);reply(q);setView('chat')
   if(q) requestAnimationFrame(()=>input.current?.focus())
 }
 useEffect(()=>{
   const t=Date.now()
   tick(t)
   publish(thoughts.slice(1).map((text,i)=>({text,author:i+1,time:t-[12,83,285,560][i]*60000})))
   const timer=setInterval(()=>tick(Date.now()),1000)
   function shortcut(e:KeyboardEvent){
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
       e.preventDefault();profile.current?.close();actions.current?.close();commands()
     }
     if(e.key==='Escape'&&!document.querySelector('dialog[open]')){setFocus(false);edit(false);setView('list');reply(undefined)}
   }
   window.addEventListener('keydown',shortcut)
   return ()=>{clearInterval(timer);window.removeEventListener('keydown',shortcut)}
 },[])
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[threads,chat,view,quote])
 const contacts=names.map((_,i)=>i).filter(i=>i&&names[i].toLowerCase().includes(filter.toLowerCase()))
 function context(q:Quote){return <blockquote>{q.expires && q.expires<=now?'This note has expired.':q.text}</blockquote>}
 const key=chat+'-'+target
 const current=threads[chat][target]
 function react(index:number){
   mark({...marks,[key]:marks[key]===index?-1:index})
   actions.current?.close()
 }
 const results=[
   ...names.slice(1).map((name,i)=>({title:name,kind:'Chat',run:()=>open(i+1)})),
   {title:'Write a note',kind:'Action',run:()=>{setFocus(false);setView('notes');edit(true)}},
   {title:'My profile',kind:'Action',run:()=>showProfile(0)},
   {title:'Saved messages',kind:'Action',run:()=>commands(true)},
   ...Object.entries(threads).flatMap(([id,messages])=>messages.map((m,i)=>({
     title:m.text,kind:names[Number(id)],id:id+'-'+i,run:()=>{
       open(Number(id))
       requestAnimationFrame(()=>requestAnimationFrame(()=>{
         const node=document.getElementById('msg-'+id+'-'+i)
         node?.scrollIntoView({block:'center'})
         node?.focus({preventScroll:true})
       }))
     }
   })))
 ].filter(item=>(!bookmarks||('id' in item&&saved.includes(String(item.id))))&&
   (item.title+' '+item.kind).toLowerCase().includes(query.trim().toLowerCase()))
 function execute(index:number){
   if(!results[index])return
   palette.current?.close()
   results[index].run()
 }
 return <main data-view={view} data-focus={focus}>
  <aside>
   <header><strong>MONO<span>.</span></strong><button className="saved" aria-label="Saved messages" onClick={()=>commands(true)}><Bookmark/></button></header>
   <label><Search/><input ref={find} placeholder="Find people" value={filter} onChange={e=>search(e.target.value)}/><button className="shortcut" aria-label="Command palette" onClick={()=>commands()}>Ctrl K</button></label>
   <h2>Chats <small>{contacts.length}</small></h2>
   <section>{contacts.map(i=>{
    const last=threads[i].at(-1)!
    return <button key={i} className={'person '+(chat===i?'chosen':'')} onClick={()=>open(i)}>
     <Avatar id={i}/><div><b>{names[i]}</b><p>{last.text}</p></div><small>{last.time}</small>
    </button>
   })}{!contacts.length&&<p>No matches</p>}</section>
   <footer><button className="profile" onClick={()=>showProfile(0)}><Avatar id={0}/><span>My profile<br/><small>{status}</small></span><ChevronRight/></button></footer>
  </aside>
  <article>
   <header><button className="mobile" aria-label="Back" onClick={()=>setView('list')}><ArrowLeft/></button>
    <button className="identity" onClick={()=>showProfile(chat)}><Avatar id={chat}/><span><b>{names[chat]}</b><small>Open to talk</small></span></button>
    <button className="focus" aria-label="Focus mode" title="Focus mode" aria-pressed={focus} onClick={()=>setFocus(!focus)}>{focus?<Minimize2/>:<Maximize2/>}</button>
    <button className="tablet" onClick={()=>setView('notes')}><NotebookText/> Notes</button>
   </header>
   <section className="stream" onTouchStart={e=>{
     const t=e.touches[0]
     start.current=e.touches.length===1 && t.clientX>24 && window.innerWidth<768?
       {x:t.clientX,y:t.clientY,index:(e.target as Element).closest<HTMLElement>('[data-index]')?.dataset.index}:null
   }} onTouchCancel={()=>start.current=null} onTouchEnd={e=>{
     const origin=start.current
     start.current=null
     if(!origin)return
     const t=e.changedTouches[0]
     const action=gesture(t.clientX-origin.x,t.clientY-origin.y)
     if(action==='notes')setView('notes')
     if(action==='reply'&&origin.index!==undefined)open(chat,{text:threads[chat][Number(origin.index)].text})
   }}><small>TODAY · LOCAL DEMO</small>
    {threads[chat].map((m,i)=>{
     const mid=chat+'-'+i
     const reaction=reactions[marks[mid]]
     const Icon=reaction?.[1]
     return <div className="message" data-index={i} key={mid} tabIndex={-1} id={'msg-'+mid}><Avatar id={m.who}/>
     <div><b>{names[m.who]}</b> <small>{m.time}</small>{saved.includes(mid)&&<Bookmark className="flag"/>}{m.quote&&context(m.quote)}<p>{m.text}</p>
     {Icon&&<button className="reaction" key={marks[mid]} aria-label={'Remove '+reaction[0]} onClick={()=>mark({...marks,[mid]:-1})}><Icon/>1</button>}</div>
     <div className="tools"><button aria-label="Reply" onClick={()=>open(chat,{text:m.text})}><Reply/></button>
     <button aria-label="Message actions" onClick={()=>{choose(i);actions.current?.showModal()}}><Ellipsis/></button></div>
    </div>})}<div ref={end}/>
   </section>
   <form onSubmit={e=>{
     e.preventDefault()
     if(chatCheck.level==='block')return
     if(chatCheck.level==='warn'&&!window.confirm(chatCheck.reason+' Send anyway?'))return
     const msg={who:0,text:draft.trim(),quote,time:new Date().toTimeString().slice(0,5)}
     setThreads({...threads,[chat]:[...threads[chat],msg]})
     write({...drafts,[chat]:''});reply(undefined);input.current?.focus()
   }}>
    {quote&&<div className="context">{context(quote)}<button type="button" aria-label="Cancel reply" onClick={()=>reply(undefined)}><X/></button></div>}
    <label><input ref={input} value={draft} onChange={e=>write({...drafts,[chat]:e.target.value})} placeholder={'Message '+names[chat]+'…'}/>
     <button className="action" disabled={chatCheck.level==='block'} aria-label="Send"><ArrowUp/></button></label>
    <p role="status" className="safety">{draft.trim()&&chatCheck.reason}</p>
   </form>
  </article>
  <aside className="notes">
   <header><h2>Notes</h2><small>24 H</small><button className="action" aria-label="Write a note" onClick={()=>edit(true)}><Plus/></button>
   <button className="tablet" aria-label="Close notes" onClick={()=>setView('chat')}><X/></button></header>
   <section>
   {editing&&<form onSubmit={e=>{
     e.preventDefault();const time=Date.now()
     if(!canPost(notes,text,time)||noteCheck.level==='block')return
     if(noteCheck.level==='warn'&&!window.confirm(noteCheck.reason+' Post anyway?'))return
     publish([{author:0,text:text.trim(),time},...active(notes,time)]);setText('');edit(false)
   }}>
    <textarea autoFocus placeholder="What’s on your mind?" value={text} onChange={e=>setText(e.target.value)}/>
    <div className="context"><small>{Array.from(text).length}/280</small><button type="button" onClick={()=>edit(false)}>Cancel</button>
    <button className="action" disabled={!canPost(notes,text,now)||noteCheck.level==='block'}>Post</button></div>
    <p role="status" className="safety">{text.trim()&&noteCheck.reason}</p>
    {!canPost(notes,'a',now)&&<p>Five notes per hour. Try again later.</p>}
   </form>}
   {active(notes,now).map(n=><button key={n.time} disabled={!n.author} className="note" onClick={()=>open(n.author,{text:n.text,expires:n.time+day})}>
     <div><Avatar id={n.author}/>{names[n.author]}<small>{Math.ceil((n.time+day-now)/3600000)}h left</small></div>
     <p>{n.text}</p>{!!n.author&&<div><ArrowUpRight/> Reply privately</div>}
     <span className="life" style={{transform:'scaleX('+Math.min(1,(n.time+day-now)/day)+')'}}/>
   </button>)}
   </section>
  </aside>
  <nav><button onClick={()=>setView('list')}><MessageSquare/> Chats</button><button onClick={()=>setView('notes')}><NotebookText/> Notes</button><button className="action" aria-label="Write note" onClick={()=>{setView('notes');edit(true)}}><Plus/></button></nav>
  {notice&&<output>{notice}</output>}
  <dialog ref={actions} aria-label="Message actions" onClick={e=>{if(e.target===actions.current)actions.current.close()}}>
   <div><header><b>Message actions</b><button aria-label="Close" onClick={()=>actions.current?.close()}><X/></button></header>
    <blockquote>{current?.text}</blockquote>
    <div className="emotes">{reactions.map(([label,Icon],i)=><button key={label} aria-label={label} aria-pressed={marks[key]===i} onClick={()=>react(i)}><Icon/></button>)}</div>
    <button className="choice" onClick={()=>{actions.current?.close();open(chat,{text:current.text})}}>Reply<Reply/></button>
    <button className="choice" onClick={async()=>{actions.current?.close();try{await navigator.clipboard.writeText(current.text);notify('Message copied')}catch{notify('Clipboard unavailable')}}}>Copy text<Copy/></button>
    <button className="choice" onClick={()=>{
      const exists=saved.includes(key)
      save(exists?saved.filter(k=>k!==key):[...saved,key])
      actions.current?.close();notify(exists?'Removed from saved':'Message saved')
    }}>{saved.includes(key)?'Unsave':'Save message'}<Bookmark/></button>
   </div>
  </dialog>
  <dialog className="palette" ref={palette} aria-label="Command palette" onClick={e=>{if(e.target===palette.current)palette.current.close()}}>
   <div><header><Command/><input aria-label="Search commands" placeholder={bookmarks?'Search saved messages':'Search chats, messages and actions'} value={query} onChange={e=>{ask(e.target.value);select(0)}} onKeyDown={e=>{
     if(e.nativeEvent.isComposing)return
     if(e.key==='Enter')execute(selected)
     if(results.length&&['ArrowUp','ArrowDown'].includes(e.key)){
       e.preventDefault()
       const next=(selected+(e.key==='ArrowUp'?-1:1)+results.length)%results.length
       select(next);palette.current?.querySelectorAll('section button')[next]?.scrollIntoView({block:'nearest'})
     }
    }}/><button aria-label="Close" onClick={()=>palette.current?.close()}><X/></button></header>
    <section>{results.map((item,i)=><button className="choice" key={i} data-active={selected===i} onClick={()=>execute(i)}><span>{item.title}</span><small>{item.kind}</small></button>)}
    {!results.length&&<p>{bookmarks&&!saved.length?'Save a message from its ••• menu.':'No matches'}</p>}</section>
   </div>
  </dialog>
  <dialog ref={profile} aria-label="Profile" onClick={e=>{if(e.target===profile.current)profile.current.close()}}>
   <div>
    <header className="cover"><Avatar id={person}/><button aria-label="Close" onClick={()=>profile.current?.close()}><X/></button></header>
    <div className="bio"><h2>{person?names[person]:'My profile'}</h2><small>@{names[person].toLowerCase().replace(' ','.')}</small>
     <p>{bios[person]}</p><small>{person?'Open to talk':'LIVE STATUS'}</small></div>
    {person?<button className="choice" onClick={()=>{profile.current?.close();input.current?.focus()}}>Message<MessageSquare/></button>:['Open to talk','Focusing','Chilling','In transit'].map(s=>
     <button className="choice" key={s} aria-pressed={s===status} onClick={()=>{setStatus(s);profile.current?.close()}}>{s}{s===status&&<Check/>}</button>)}
   </div>
  </dialog>
 </main>
}
