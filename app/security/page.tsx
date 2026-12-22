import {authClient} from '../auth/client'
import Link from 'next/link'
import {redirect} from 'next/navigation'
import {MonitorSmartphone,ArrowLeft} from 'lucide-react'
import Submit from '../auth/Submit'
import {deviceName} from '../../lib/device'

type Session={started_at:string,agent:string|null,is_current:boolean}
async function endOthers(){
 'use server'
 const client=await authClient()
 if(!(await client.auth.getUser()).data.user)redirect('/login')
 const {error}=await client.auth.signOut({scope:'others'})
 redirect('/security?result='+(error?'failed':'done'))
}
export default async function Security({searchParams}:{searchParams:Promise<{result?:string}>}){
 const client=await authClient()
 if(!(await client.auth.getUser()).data.user)redirect('/login')
 const {data,error}=await client.rpc('mono_sessions')
 const sessions:Session[]=data??[]
 const {result}=await searchParams
 return <main className="gate single"><div className="panel">
  <Link href="/account"><ArrowLeft/> Account</Link>
  <h2>Sessions</h2>
  <p>Sign-in times in Dhaka time. Browser labels are estimates, not verified device identities.</p>
  {result&&<p role="status">{result==='done'?'Signed out other sessions.':'Unable to end sessions. Try again.'}</p>}
  {error||!sessions.some(s=>s.is_current)?<p role="alert">Cannot verify this session. Try signing in again.</p>:<>
   {sessions.map((s,i)=><div key={i} className="session">
    <MonitorSmartphone/><div><b>{deviceName(s.agent)}</b><br/><small>{new Date(s.started_at).toLocaleString('en-GB',{timeZone:'Asia/Dhaka'})}</small></div>
    {s.is_current&&<small>THIS SESSION</small>}
   </div>)}
   {sessions.length>1?<details><summary>Sign out other sessions</summary>
     <p>All other sessions will need to sign in again. This session stays active.</p>
     <form action={endOthers}><Submit title="Confirm sign out"/></form>
   </details>:<p>No other sessions found.</p>}
  </>}
  <a href="/security">Refresh sessions</a>
 </div></main>
}
