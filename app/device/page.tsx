import {redirect} from 'next/navigation'
import Link from 'next/link'
import {ArrowLeft,Smartphone,ShieldCheck,Bell} from 'lucide-react'
import {authClient} from '../auth/client'
import {Install} from '../DeviceRuntime'
import Alerts from './Alerts'
import {applicationKey} from '../../lib/web-push'
import './device.css'
export default async function Device(){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const {data}=await client.rpc('mono_alerts',{action:'status'})
 let appKey=''
 try{if(process.env.MONO_PUSH_WRAP&&process.env.MONO_PUSH_SUBJECT)appKey=applicationKey()}catch{}
 return <main className="gate single"><div className="panel devicePanel">
  <Link href="/account"><ArrowLeft/> Account</Link>
  <h2>This device</h2>
  <div className="deviceCard"><h3><Smartphone/> Install MONO</h3><Install/>
   <small>Offline access</small><p>Only the offline screen and icons are cached. Reconnect to sync conversations.</p></div>
  <div className="deviceCard"><h3><Bell/> Message alerts</h3>
   <p>For standard chats on this session. Notifications hide names and message text.</p>
   {data&&appKey?<Alerts initial={data} appKey={appKey}/>:<p role="status">Alerts unavailable. Check your session and server settings.</p>}
  </div>
  <Link href="/security"><ShieldCheck/> Manage signed-in devices</Link>
 </div></main>
}
