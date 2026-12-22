'use client'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
export default function Live({standard=false}:{standard?:boolean}){
 const router=useRouter()
 const [label,set]=useState('Connecting…')
 useEffect(()=>{
   let source:EventSource|undefined
   let timer:ReturnType<typeof setTimeout>
   let queued=false
   const refresh=()=>{
     if(queued)return
     queued=true
     timer=setTimeout(()=>{queued=false;if(!document.hidden)router.refresh()},100)
   }
   function connect(){
     source?.close()
     if(document.hidden)return
     source=new EventSource('/people/events'+(standard?'?standard':''))
     if(standard)source.addEventListener('composing',event=>window.dispatchEvent(new CustomEvent('mono-typing',{detail:JSON.parse((event as MessageEvent).data)})))
     source.onmessage=()=>{set('Live updates');refresh()}
     source.onerror=()=>set('Reconnecting…')
   }
   const fallback=setInterval(()=>{if(!document.hidden&&source?.readyState!==EventSource.OPEN){refresh();if(source?.readyState===EventSource.CLOSED)connect()}},20000)
   connect()
   document.addEventListener('visibilitychange',connect)
   return ()=>{source?.close();clearTimeout(timer);clearInterval(fallback);document.removeEventListener('visibilitychange',connect)}
 },[router,standard])
 return <small aria-live="polite">{label}</small>
}
