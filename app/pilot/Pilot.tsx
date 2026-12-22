'use client'
import Link from 'next/link'
import {useState,useEffect,useRef} from 'react'
import {ChevronLeft,LockKeyhole,ArrowUp,Reply,X} from 'lucide-react'
import {readKey,type PrivateKey,type PublicKey} from 'openpgp'
import {provision,unlock} from '../../lib/pilot-key'
import {seal,openPacket,type Quote} from '../../lib/lab-crypto'
import {checkText} from '../../lib/safety'
import {gesture} from '../../lib/gesture'
import {pilot,signal} from './actions'

type Device={revision:string|null,armor:string|null}
type Active={key:PrivateKey,revision:string}
type Contact={ref:string,handle:string,label:string}
const print=(key:PublicKey)=>key.getFingerprint().toUpperCase().match(/.{1,4}/g)?.join(' ')

export default function Pilot({owner,handle,contacts}:{owner:string,handle?:string,contacts:Contact[]}){
 const prefix='mono:pilot:'+owner
 const [device,deviceSet]=useState<Device>()
 const [local,setLocal]=useState(false)
 const [active,setActive]=useState<Active>()
 const [busy,setBusy]=useState(false)
 const [error,report]=useState('')
 const [replace,setReplace]=useState(false)
 useEffect(()=>{
  pilot(owner,{kind:'device'}).then(r=>{
   if(!r.ok)throw Error()
   setLocal(!!localStorage.getItem(prefix+':'+r.data.revision))
   deviceSet(r.data)
  }).catch(()=>report('Cannot load device. Check browser storage and sign in again.'))
  function hide(){location.reload()}
  window.addEventListener('pageshow',restore)
  function restore(e:PageTransitionEvent){if(e.persisted)hide()}
  return ()=>window.removeEventListener('pageshow',restore)
 },[owner,prefix])
 const create=!local||replace
 return <main className="pilot"><div className="workspace">
  <header>{active&&handle?<Link href="/pilot"><ChevronLeft/> Chats</Link>:<Link href="/account"><ChevronLeft/> Account</Link>}<b>{handle?'@'+handle:'Private chat'}</b>
   {active?<button onClick={()=>location.reload()}><LockKeyhole/> Lock</button>:<small>PILOT</small>}</header>
  <p className="warning">Experimental · Test messages only. One active browser key per account. No recovery or forward secrecy.</p>
  {error&&<p role="alert">{error}</p>}
  {!active&&device&&<form className="vault" onSubmit={async e=>{
   e.preventDefault()
   const form=e.currentTarget
   const pass=String(new FormData(form).get('pass'))
   if(create&&pass!==new FormData(form).get('confirm')){report('Passphrases differ.');return}
   setBusy(true);report('')
   try{
    let revision=device.revision
    let secret=localStorage.getItem(prefix+':'+revision)
    let armor=device.armor
    if(create){
     const pair=await provision(pass)
     secret=pair.secret;armor=pair.armor
     const backup=prefix+':pending:'+crypto.randomUUID()
     localStorage.setItem(backup,secret)
     const result=await pilot(owner,{kind:'device',key:armor,previous:revision})
     if(!result.ok)throw Error()
     revision=result.data.revision
     localStorage.setItem(prefix+':'+revision,secret)
     localStorage.removeItem(backup)
     deviceSet(result.data);setLocal(true);setReplace(false)
    }
    if(!revision||!secret||!armor)throw Error()
    const key=await unlock(secret,pass)
    if(key.getFingerprint()!==(await readKey({armoredKey:armor})).getFingerprint())throw Error()
    form.reset();setActive({key,revision})
   }catch{report(create?'Device registration failed. Reload before retrying.':'Unlock failed. Check your passphrase.')}
   finally{setBusy(false)}
  }}>
   <h1>{!create?'Unlock this browser':device.revision?'Replace device key':'Set up this browser'}</h1>
   <p>{create?'Use a separate 14+ character passphrase. Your encrypted private key stays in this browser. Clearing site data loses access.':'Enter your device passphrase to unlock your private key locally.'}</p>
   {create&&device.revision&&<label><input type="checkbox" required/> I understand that replacing the key removes access to previous messages and requires contacts to verify again.</label>}
   <input type="password" name="pass" aria-label="Device passphrase" placeholder="Device passphrase" autoComplete={create?'new-password':'current-password'} required minLength={14} maxLength={200}/>
   {create&&<input type="password" name="confirm" placeholder="Repeat passphrase" aria-label="Repeat passphrase" autoComplete="new-password" required/>}
   <button disabled={busy} className="action">{busy?'Working…':create?'Register browser key':'Unlock'}</button>
   {local&&<button type="button" disabled={busy} onClick={()=>setReplace(!replace)}>{replace?'Cancel':'Replace key'}</button>}
  </form>}
  {active&&!handle&&<section><h2>My fingerprint</h2><code>{print(active.key)}</code>
   <h2>Connections</h2>
   {contacts.map(p=><Link className="peer" key={p.handle} href={'/pilot?with='+p.ref}>{p.label} · @{p.handle}</Link>)}
   {!contacts.length&&<p>Connect with another registered tester first.</p>}
   <Link className="peer" href="/people">Manage connections ↗</Link></section>}
  {active&&handle&&<Thread key={handle} owner={owner} handle={handle} active={active}/>}
 </div></main>
}

type History={own:boolean,client_id:string,payload:string,created_at:string}
type Snapshot={peer:string,revision:string,armor:string,rows:History[]}
type Line={id:string,text:string,own:boolean,reply?:Quote,time?:string}
function Thread({owner,handle,active}:{owner:string,handle:string,active:Active}){
 const [snapshot,setSnapshot]=useState<Snapshot>()
 const [peer,setPeer]=useState<PublicKey>()
 const [remember,setRemember]=useState(false)
 const [verified,verify]=useState(false)
 const [lines,setLines]=useState<Line[]>([])
 const [draft,write]=useState('')
 const [error,report]=useState('')
 const [busy,pending]=useState(false)
 const reload=useRef<()=>void>(()=>{})
 const [retry,setRetry]=useState<{id:string,packet:string,revision:string}>()
 const [outgoing,setOutgoing]=useState<{id:string,text:string}>()
 const end=useRef<HTMLDivElement>(null)
 const [quote,choose]=useState<Line>()
 const input=useRef<HTMLInputElement>(null)
 const touch=useRef<{x:number,y:number} | null>(null)
 const [status,statusSet]=useState('')
 const lastTyping=useRef(0)
 const contact=snapshot?.peer,revisionId=snapshot?.revision
 function reply(line:Line){
  if(busy||retry)return
  choose(line);input.current?.focus()
 }
 function typing(){
  if(!contact||!revisionId||Date.now()-lastTyping.current<2000)return
  lastTyping.current=Date.now()
  void signal(contact,active.revision,revisionId,true).catch(()=>{})
 }
 const generation=useRef(0)
 const storageKey='mono:verified:'+owner+':'+handle
 function identity(data:Snapshot,key:PublicKey){
  return JSON.stringify([active.revision,active.key.getFingerprint(),data.peer,data.revision,key.getFingerprint()])
 }
 const room=snapshot?['mono-pilot-1',...[owner,snapshot.peer].sort(),...[active.revision,snapshot.revision].sort()].join(':'):''
 useEffect(()=>{
  let gone=false,reading=false,again=false
  async function read(){
   if(reading||document.hidden||gone)return
   reading=true
   try{
    const response=await pilot(owner,{kind:'thread',handle,mine:active.revision})
    if(!response.ok)throw Error()
    const data:Snapshot=response.data
    const key=data.armor?await readKey({armoredKey:data.armor}):undefined
    if(key?.isPrivate())throw Error()
    if(gone)return
    if(!key||snapshot?.peer!==data.peer||snapshot?.revision!==data.revision||peer?.getFingerprint()!==key.getFingerprint()){
     generation.current++;choose(undefined)
     let saved=false
     try{saved=!!key&&localStorage.getItem(storageKey)===identity(data,key)}catch{}
     verify(saved&&!snapshot);setLines([]);setRetry(undefined);setOutgoing(undefined);setRemember(false)
     if(snapshot?.revision){
      write('')
      try{localStorage.removeItem(storageKey)}catch{}
      report('Device changed. Verify again before sending.')
     }
    }
    setPeer(key);setSnapshot(data)
   }catch{
    if(!gone){generation.current++;choose(undefined);setOutgoing(undefined);setRetry(undefined);write('');verify(false);setPeer(undefined);setSnapshot(undefined);setLines([]);report('Connection unavailable. Reload to check device and contact access.')}
   }finally{reading=false;if(again){again=false;void read()}}
  }
  const stream=new EventSource('/people/events?pilot')
  let onlineUntil=0,typingUntil=0
  const update=()=>statusSet(Date.now()<typingUntil?'Typing…':Date.now()<onlineUntil?'Online':'')
  update()
  stream.addEventListener('activity',event=>{
   if(!verified||gone)return
   const data=JSON.parse((event as MessageEvent).data)
   if(data?.peer!==contact||data.revision!==revisionId||data.target!==active.revision)return
   onlineUntil=Date.now()+32000
   if(data.typing===true)typingUntil=Date.now()+4000
   update()
  })
  function pulse(){
   if(verified&&contact&&revisionId&&!document.hidden&&!gone)
    void signal(contact,active.revision,revisionId,false).catch(()=>{})
  }
  stream.onopen=pulse
  document.addEventListener('visibilitychange',pulse)
  const heartbeat=setInterval(pulse,14000)
  const expiry=setInterval(update,1000)
  reload.current=()=>{if(reading)again=true;else void read()}
  stream.onmessage=read
  const timer=setInterval(read,20000)
  document.addEventListener('visibilitychange',read)
  void read()
  return ()=>{gone=true;clearInterval(heartbeat);clearInterval(expiry);document.removeEventListener('visibilitychange',pulse);stream.close();clearInterval(timer);document.removeEventListener('visibilitychange',read)}
 },[owner,active,handle,verified,snapshot?.peer,snapshot?.revision,peer?.getFingerprint()])
 useEffect(()=>{
  if(!verified||!peer||!snapshot)return
  let gone=false
  async function decode(data:Snapshot,key:PublicKey){
   const result:Line[]=[]
   for(const row of data.rows){
    if(gone)return
    let reply:Quote|undefined
    let text='Unverified message hidden'
    try{
     const bytes=Uint8Array.from(atob(row.payload),c=>c.charCodeAt(0))
     const msg=await openPacket(room,active.key,key,bytes,row.own)
     if(msg.id===row.client_id&&msg.kind==='text'){reply=msg.reply;text=checkText(msg.body,'chat').level==='pass'?msg.body:'Hidden by safety filter'}
    }catch{/* Leave unverified data hidden. */}
    result.push({text,reply,time:row.created_at,id:row.client_id,own:row.own})
   }
   if(!gone)setLines(result)
  }
  void decode(snapshot,peer)
  return ()=>{gone=true}
 },[verified,peer,snapshot,active,room])
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[lines.length,outgoing])
 const check=checkText(draft,'chat')
 async function send(){
  if(!snapshot||!peer||!verified||busy||(!retry&&check.level!=='pass'))return
  const attempt=generation.current
  pending(true);report('')
  try{
   const id=retry?.id??crypto.randomUUID()
   setOutgoing({id,text:draft})
   const reference=quote?{id:quote.id,from:(quote.own?active.key:peer).getFingerprint()}:undefined
   const packet=retry?.packet??btoa(String.fromCharCode(...await seal(room,active.key,peer,id,draft,'text',reference)))
   if(attempt!==generation.current)return
   const revision=retry?.revision??snapshot.revision
   if(revision!==snapshot.revision)throw Error()
   setRetry({id,packet,revision})
   const response=await pilot(owner,{kind:'thread',handle,mine:active.revision,theirs:revision,id,packet})
   if(attempt!==generation.current)return
   if(!response.ok)throw Error()
   setLines(prev=>prev.some(l=>l.own&&l.id===id)?prev:[...prev,{id,text:draft,own:true,reply:reference,time:new Date().toISOString()}])
   setOutgoing(undefined);setRetry(undefined);write('');choose(undefined);reload.current()
  }catch{if(attempt!==generation.current)return;setOutgoing(undefined);report('Send not confirmed. Check connectivity and device status before retrying.')}
  finally{pending(false)}
 }
 return <>
  {error&&<p role="alert">{error}</p>}
  {verified&&<div className="activity" role="status">{status||'Verified device'}</div>}
  <section>
   {snapshot&&!peer&&<p>Waiting for this contact to register a browser key.</p>}
   {peer&&<details open={!verified}><summary>Device verification</summary>
    <p>Your fingerprint</p><code>{print(active.key)}</code>
    <p>@{handle}</p><code>{print(peer)}</code>
    {!verified&&<><p>Compare both full fingerprints with your contact over a trusted call. Only confirm if both match.</p>
    <label className="remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Remember these fingerprints on this browser</label>
    <button className="action" onClick={()=>{
     if(!snapshot)return
     verify(true);report('')
     try{
      if(remember)localStorage.setItem(storageKey,identity(snapshot,peer))
      else localStorage.removeItem(storageKey)
     }catch{report('Browser storage unavailable. Verification applies to this chat only.')}
    }}>Both fingerprints match</button></>}
    {verified&&<button type="button" disabled={busy} onClick={()=>{
     try{localStorage.removeItem(storageKey)}catch{report('Could not clear saved verification.')}
     verify(false);setRemember(false)
    }}>Verify again</button>}
   </details>}
   {verified&&<small>Last 50 messages · Verified fingerprints</small>}
   {verified&&lines.map(line=>{
    const parent=line.reply&&lines.find(l=>l.id===line.reply?.id&&(l.own?active.key:peer)?.getFingerprint()===line.reply?.from)
    return <div className="line" key={String(line.own)+line.id}
     onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}}
     onTouchEnd={e=>{
      const t=touch.current;touch.current=null
      if(t&&gesture(e.changedTouches[0].clientX-t.x,e.changedTouches[0].clientY-t.y)==='reply')reply(line)
     }}>
     <div className="byline"><b>{line.own?'You':'@'+handle}</b>
      {line.time&&<small>{new Date(line.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small>}
      <button aria-label="Reply" disabled={busy||!!retry} onClick={()=>reply(line)}><Reply size={17}/></button>
     </div>
     {line.reply&&<blockquote>{parent?(parent.own?'You':'@'+handle)+' · '+parent.text:'Original message unavailable'}</blockquote>}
     <p>{line.text}</p></div>
   })}
   {verified&&outgoing&&!lines.some(l=>l.own&&l.id===outgoing.id)&&<div className="line sending" role="status"><b>You · Sending…</b><p>{outgoing.text}</p></div>}
   <div ref={end}/>
  </section>
  {verified&&<form onSubmit={e=>{e.preventDefault();void send()}}>
   {quote&&<div className="quoted"><blockquote>Reply to {quote.own?'yourself':'@'+handle} · {quote.text}</blockquote>
    <button type="button" disabled={busy||!!retry} aria-label="Cancel reply" onClick={()=>choose(undefined)}><X size={16}/></button></div>}
   <label><input ref={input} aria-label="Message" placeholder="Test message" maxLength={1500} disabled={busy||!!retry} value={busy?'':draft} onChange={e=>{write(e.target.value);if(e.target.value.trim())typing()}}/>
    <button className="action" aria-label="Send" disabled={busy||(!retry&&check.level!=='pass')}>{retry?'Retry':<ArrowUp/>}</button></label>
   {retry&&!busy&&<button type="button" onClick={()=>setRetry(undefined)}>Edit draft</button>}
   {draft&&check.reason&&<p>{check.reason}</p>}
  </form>}
 </>
}
