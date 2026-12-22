'use client'
import {useEffect,useState} from 'react'
type Settings={enabled:boolean,quiet:boolean}
export default function Alerts({initial,appKey}:{initial:Settings,appKey:string}){
 const [prefs,set]=useState(initial)
 const [quiet,change]=useState(initial.quiet)
 const [busy,wait]=useState(false)
 const [ready,allow]=useState(false)
 const [info,report]=useState('')
 useEffect(()=>{
  if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)){
   report('Push unavailable here. Try a supported browser or install MONO on your home screen.')
   return
  }
  allow(true)
  if(Notification.permission==='denied')report('Notifications are blocked in your browser settings.')
 },[])
 async function test(){
  wait(true);report('')
  try{
   const res=await fetch('/device/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'test'})})
   if(res.status===429){report('Wait one minute before another test.');return}
   if(!res.ok)throw Error()
   report('Push service accepted the test. Check your notification center for a MONO alert.')
  }catch{report('Test failed. Check your permissions and re-enable alerts.')}
  finally{wait(false)}
 }
 async function save(enable:boolean){
  wait(true);report('')
  try{
   let endpoint
   if(enable){
    if(await Notification.requestPermission()!=='granted'){report('Allow notifications in this browser to enable alerts.');return}
    const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(reject,8000))])
    const key=Uint8Array.from(atob(appKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
    const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
    endpoint=subscription.endpoint
   }
   const res=await fetch('/device/push',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:enable?'enable':'disable',endpoint,quiet})})
   if(!res.ok)throw Error()
   const result:Settings=await res.json()
   set(result);change(result.quiet)
   report(enable?'Alerts enabled on this device.':'Alerts off for this session.')
   if(!enable&&ready){
    const sw=await navigator.serviceWorker.getRegistration()
    const subscription=await sw?.pushManager.getSubscription()
    await subscription?.unsubscribe().catch(()=>false)
   }
  }catch{report('Could not update alerts. Check browser permissions and reconnect.')}
  finally{wait(false)}
 }
 return <>
  <label><input type="checkbox" checked={quiet} disabled={busy||!ready} onChange={e=>change(e.target.checked)}/>
   Quiet hours · 10 PM – 7 AM Dhaka</label>
  {(!prefs.enabled||prefs.quiet!==quiet)&&<button className="action" disabled={busy||!ready} onClick={()=>save(true)}>{prefs.enabled?'Save hours':'Enable alerts'}</button>}
  {prefs.enabled&&<><p>Send a standard alert to this device, even during quiet hours. No chat message is created.</p>
   <button className="action" disabled={!ready||busy} onClick={test}>Send test notification</button></>}
  {prefs.enabled&&<button disabled={busy} onClick={()=>save(false)}>Turn off alerts</button>}
  {info&&<p role="status">{info}</p>}
 </>
}
