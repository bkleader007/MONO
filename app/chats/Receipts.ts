import {useEffect,type RefObject} from 'react'
import {eventRequest} from './Activity'

export function useReceipts(container:RefObject<HTMLElement|null>,ref:string,unread:string){
 useEffect(()=>{
  if(!container.current||!unread)return
  const visible=new Set<string>()
  const seen=new Set<string>()
  const loaded=new Set(unread.split(','))
  let timer:ReturnType<typeof setTimeout>,gone=false
  function schedule(){
   clearTimeout(timer)
   timer=setTimeout(flush,180)
  }
  async function flush(){
   const read=document.hasFocus()&&!document.hidden&&!document.querySelector('dialog[open]')?[...visible].filter(id=>!seen.has(id)):[]
   if(!read.length&&!loaded.size)return
   const batch=[...loaded].slice(0,50)
   const watching=read.slice(0,50)
   try{
    await eventRequest('ack',ref,{loaded:batch,seen:watching})
    batch.forEach(id=>loaded.delete(id))
    watching.forEach(id=>seen.add(id))
    if(!gone&&loaded.size)schedule()
   }catch{if(!gone)timer=setTimeout(flush,5000)}
  }
  const observer=new IntersectionObserver(entries=>{
   for(const e of entries){
    const id=(e.target as HTMLElement).dataset.incoming!
    if(e.intersectionRatio>=.5||e.intersectionRect.height>=(e.rootBounds?.height??Infinity)*.8)visible.add(id)
    else visible.delete(id)
   }
   schedule()
  },{root:container.current,threshold:[0,.1,.25,.5,1]})
  container.current.querySelectorAll('[data-incoming]').forEach(el=>observer.observe(el))
  schedule()
  window.addEventListener('focus',schedule)
  document.addEventListener('close',schedule,true)
  document.addEventListener('visibilitychange',schedule)
  return ()=>{gone=true;clearTimeout(timer);observer.disconnect();window.removeEventListener('focus',schedule);document.removeEventListener('close',schedule,true);document.removeEventListener('visibilitychange',schedule)}
 },[ref,unread,container])
}
