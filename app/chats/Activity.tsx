'use client'
import {createContext,useContext,useState,useEffect} from 'react'
import {checkText} from '../../lib/safety'

export type Contact={ref:string,label:string,handle:string,portrait?:string,preview?:string,mine?:boolean,stamp?:string,unread:number}
export const safe=(body:string)=>checkText(body,'chat').level==='pass'?body:'Hidden by safety filter'
export async function eventRequest<T>(op:string,ref?:string,args:object={}):Promise<T>{
 const res=await fetch('/chats/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,ref,args}),signal:AbortSignal.timeout(12000)})
 if(op==='pulse'&&res.status===401)window.location.replace('/security')
 if(!res.ok)throw Error('Unavailable')
 return res.json()
}
const Online=createContext<string[]>([])
export function Activity({children}:{children:React.ReactNode}){
 const [online,set]=useState<string[]>([])
 useEffect(()=>{
  let disposed=false
  async function pulse(){
   if(document.hidden)return
   const refs=await eventRequest<string[]>('pulse').catch(()=>[])
   if(!disposed)set(refs)
  }
  void pulse()
  const timer=setInterval(pulse,12000)
  document.addEventListener('visibilitychange',pulse)
  return ()=>{disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',pulse)}
 },[])
 return <Online.Provider value={online}>{children}</Online.Provider>
}
export function State({id,full=false}:{id:string,full?:boolean}){
 const online=useContext(Online).includes(id)
 const [typing,set]=useState(false)
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>
  function show(e:Event){
   if((e as CustomEvent).detail!==id)return
   set(true);clearTimeout(timer);timer=setTimeout(()=>set(false),3500)
  }
  window.addEventListener('mono-typing',show)
  return ()=>{clearTimeout(timer);window.removeEventListener('mono-typing',show)}
 },[id])
 return full?<small data-online={online||typing} aria-live="polite">{typing?'Typing…':online?'Online':'Away'}</small>:online||typing?<span className="onlineDot" aria-label="Online"/>:null
}
export function Portrait({name,photo,large=false}:{name:string,photo?:string|null,large?:boolean}){
 if(!large&&!photo){
  const initials=name.trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('')
  return <span className={'avatar a'+(name.charCodeAt(name.length-1)%6+1)} aria-hidden="true"><i>{initials.toUpperCase()}</i></span>
 }
 return <span className={large?'portrait':'miniPhoto'} aria-hidden="true"
 style={photo?{backgroundImage:'url(data:image/jpeg;base64,'+photo+')'}:undefined}>{!photo&&Array.from(name)[0]}</span>
}
