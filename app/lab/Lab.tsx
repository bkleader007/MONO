'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowUp,ChevronLeft,KeyRound,ArrowUpRight} from 'lucide-react'
import Link from 'next/link'
import {readKey,type PublicKey} from 'openpgp'
import {makeIdentity,openPacket,seal} from '../../lib/lab-crypto'
import {checkText} from '../../lib/safety'

type Row={id:string,body:string,own:boolean,delivered:boolean}
function fingerprint(value:string){return value.toUpperCase().match(/.{1,4}/g)?.join(' ')}
export default function Lab(){
 const [own,setOwn]=useState(''),[peer,setPeer]=useState(''),[link,setLink]=useState('')
 const [error,report]=useState(''),[ready,enable]=useState(false),[paused,pause]=useState(false)
 const [draft,write]=useState(''),[rows,update]=useState<Row[]>([]),[busy,sending]=useState(false)
 const ops=useRef<{confirm:()=>void,toggle:()=>void,send:(body:string)=>Promise<void> }|null>(null)
 const end=useRef<HTMLDivElement>(null)
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'})},[rows])
 useEffect(()=>{
  let disposed=false
  let cleanup=()=>{}
  async function start(){
   const fragment=location.hash.slice(1)
   const room=/^[0-9a-f-]{36}$/.test(fragment)?fragment:crypto.randomUUID()
   const identity=await makeIdentity()
   if(disposed)return
   const ownKey=identity.privateKey
   const publicKey=identity.publicKey.armor()
   setOwn(ownKey.getFingerprint())
   setLink('/lab#'+room)
   const channel=new BroadcastChannel('mono-lab:'+room)
   let contact:PublicKey|undefined,verified=false,halted=false,offline=false
   const pending=new Map<string,Uint8Array>()
   const seen=new Set<string>()
   function flush(){
    if(!verified||halted||offline||disposed)return
    for(const bytes of pending.values())channel.postMessage(bytes)
   }
   const timer=setInterval(flush,4000)
   cleanup=()=>{clearInterval(timer);channel.close();pending.clear();ops.current=null}
   channel.onmessage=async({data})=>{
    if(disposed||halted)return
    try{
     if(typeof data?.key==='string'&&data.key.length<12000){
      const key=await readKey({armoredKey:data.key})
      if(disposed||halted||key.isPrivate())return
      if(contact&&contact.getFingerprint()!==key.getFingerprint()){
       halted=true;enable(false);pending.clear();setPeer('')
       report('Device changed. Close both tabs and restart the test.');return
      }
      contact=key;setPeer(key.getFingerprint())
      if(data.hello)channel.postMessage({key:publicKey})
      return
     }
     if(!verified||!contact||offline||!(data instanceof Uint8Array))return
     const msg=await openPacket(room,ownKey,contact,data)
     if(disposed||halted||offline)return
     if(msg.kind==='receipt'){
      if(pending.delete(msg.id))update(all=>all.map(r=>r.own&&r.id===msg.id?{...r,delivered:true}:r))
      return
     }
     if(!seen.has(msg.id)){
      seen.add(msg.id)
      const check=checkText(msg.body,'chat')
      update(all=>[...all,{id:msg.id,own:false,body:check.level==='pass'?msg.body:'Hidden by local safety filter',delivered:true}])
     }
     const receipt=await seal(room,ownKey,contact,msg.id,'','receipt')
     if(!disposed&&!halted&&!offline)channel.postMessage(receipt)
    }catch{if(!disposed)report('Unable to verify a packet. It was ignored.')}
   }
   ops.current={
    confirm(){if(contact&&!halted){verified=true;enable(true)}},
    toggle(){offline=!offline;pause(offline);flush()},
    async send(body){
     if(!verified||!contact||halted||pending.size>=30)throw Error()
     const id=crypto.randomUUID()
     const bytes=await seal(room,ownKey,contact,id,body)
     if(disposed||halted)throw Error()
     pending.set(id,bytes)
     update(all=>[...all,{id,own:true,body,delivered:false}])
     flush()
    }
   }
   channel.postMessage({hello:true,key:publicKey})
  }
  start().catch(()=>report('Unable to start. Use a modern browser on HTTPS or localhost.'))
  return ()=>{disposed=true;cleanup()}
 },[])
 const filter=checkText(draft,'chat')
 return <main className="lab"><div className="bench">
  <header><Link href="/account"><ChevronLeft/>Account</Link><b>Encryption lab</b><small>LOCAL</small></header>
  <section>
   <h1>Two tabs.<br/>One conversation.</h1>
   <p>Test messages only. This uses temporary keys in this browser. Closing or reloading clears the session.</p>
   <div className="keys">
    <b><KeyRound/> This tab</b><code>{fingerprint(own)||'Creating keys…'}</code>
    {peer?<><b>Other tab</b><code>{fingerprint(peer)}</code></>:link&&<a href={link} target="_blank" rel="noopener noreferrer">Open second tab <ArrowUpRight/></a>}
    {peer&&!ready&&<><p>Compare both full fingerprints across the two tabs. Confirm in each tab only if they match.</p><button className="action" onClick={()=>ops.current?.confirm()}>Fingerprints match</button></>}
    {ready&&<button onClick={()=>ops.current?.toggle()}>{paused?'Resume delivery':'Pause delivery'}</button>}
   </div>
   {error&&<p role="alert">{error}</p>}
   {rows.map(row=><div className="packet" key={row.id}><small>{row.own?row.delivered?'YOU · RECEIVED':'YOU · QUEUED':'OTHER TAB · VERIFIED'}</small><p>{row.body}</p></div>)}
   <div ref={end}/>
  </section>
  <form onSubmit={async e=>{
   e.preventDefault()
   if(!ready||!ops.current||busy||filter.level!=='pass')return
   sending(true)
   try{await ops.current.send(draft.trim());write('')}catch{report('Message not sent. Check the session or queue.')}finally{sending(false)}
  }}>
   <label><input aria-label="Test message" disabled={!ready||busy} maxLength={1500} placeholder={ready?'Test message':'Verify both tabs to begin'} value={draft} onChange={e=>write(e.target.value)}/>
    <button className="action" aria-label="Send" disabled={!ready||busy||filter.level!=='pass'}><ArrowUp/></button></label>
   {draft.trim()&&filter.reason&&<p role="status">{filter.reason}</p>}
  </form>
 </div></main>
}
