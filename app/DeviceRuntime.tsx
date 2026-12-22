'use client'
import {useEffect,useState} from 'react'
type InstallEvent=Event&{prompt:()=>Promise<void>,userChoice:Promise<{outcome:string}>}
let promptEvent:InstallEvent|undefined
export default function DeviceRuntime(){
 const [offline,set]=useState(false)
 useEffect(()=>{
  const sync=()=>set(!navigator.onLine)
  const install=(e:Event)=>{e.preventDefault();promptEvent=e as InstallEvent;window.dispatchEvent(new Event('mono-install'))}
  const done=()=>{promptEvent=undefined;window.dispatchEvent(new Event('mono-install'))}
  sync()
  window.addEventListener('beforeinstallprompt',install)
  window.addEventListener('appinstalled',done)
  window.addEventListener('online',sync)
  window.addEventListener('offline',sync)
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{})
  return ()=>{
   window.removeEventListener('beforeinstallprompt',install)
   window.removeEventListener('appinstalled',done)
   window.removeEventListener('online',sync)
   window.removeEventListener('offline',sync)
  }
 },[])
 return offline?<output>Offline · Reconnect to sync</output>:null
}
export function Install(){
 const [mode,change]=useState('manual')
 useEffect(()=>{
  const detect=()=>change(matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone?'installed':promptEvent?'ready':'manual')
  detect();window.addEventListener('mono-install',detect)
  return ()=>window.removeEventListener('mono-install',detect)
 },[])
 return mode==='installed'?<p>Running as an installed app.</p>:mode==='ready'?<button className="action" onClick={async()=>{
  const event=promptEvent
  if(!event)return
  promptEvent=undefined
  try{await event.prompt();change((await event.userChoice).outcome==='accepted'?'installed':'manual')}catch{change('manual')}
 }}>Install MONO</button>:<p>Open the browser menu and choose Install app or Add to Home Screen. On iPhone, use Share in Safari.</p>
}
