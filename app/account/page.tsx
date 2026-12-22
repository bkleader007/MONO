import {authClient} from '../auth/client'
import {saveProfile,logout} from '../auth/actions'
import Submit from '../auth/Submit'
import {redirect} from 'next/navigation'
import Link from 'next/link'
import {ChevronRight,Users,KeyRound,MessageSquare,Bell,MonitorSmartphone} from 'lucide-react'
export default async function Account({searchParams}:{searchParams:Promise<{result?:string}>}){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const {result}=await searchParams
 const {data,error}=await client.from('profiles').select('username,display_name,status_tag,public_ref').eq('id',user.id).maybeSingle()
 return <main className="gate single"><div className="panel">
  <strong>MONO<span>.</span></strong>
  {error?<p role="alert">Profile unavailable. Reload to retry.</p>:data?
   <div className="account-hero"><h2>{data.display_name}</h2><small>@{data.username} · {data.status_tag}</small>
    <div className="account-menu">
     <Link href="/chats"><MessageSquare/>Chats<ChevronRight/></Link>
     <Link href={'/chats?profile='+data.public_ref}><Users/>My profile<ChevronRight/></Link>
     <Link href="/pilot"><KeyRound/><span>Private chat pilot<small>Experimental · Test messages only</small></span><ChevronRight/></Link>
     <Link href="/people"><Users/>People<ChevronRight/></Link>
     <Link href="/device"><Bell/>Install &amp; notifications<ChevronRight/></Link>
     <Link href="/security"><MonitorSmartphone/>Devices &amp; sessions<ChevronRight/></Link>
     <Link href="/lab"><KeyRound/><span>Encryption lab<small>Local test between two tabs</small></span><ChevronRight/></Link>
     <Link href="/demo"><MessageSquare/><span>Chat demo<small>Sample conversations</small></span><ChevronRight/></Link>
    </div></div>:
   <form action={saveProfile}>
    <h2>Make it yours</h2><p>Choose a permanent handle. Use 3–24 lowercase letters, numbers or underscores, starting with a letter.</p>
    <label><input name="name" placeholder="Display name" aria-label="Display name" maxLength={48} required/></label>
    <label>@<input name="handle" aria-label="Handle" placeholder="your_handle" maxLength={24} required autoCapitalize="none"/></label>
    {result&&result!=='logout'&&<p role="alert">{result==='taken'?'Handle unavailable. Try another.':'Could not save. Check your name and handle.'}</p>}
    <Submit title="Finish profile"/>
   </form>}
  {result==='logout'&&<p role="alert">Could not sign out. Try again.</p>}
  <form action={logout}><button>Sign out</button></form>
 </div></main>
}
