import Link from 'next/link'
import {redirect} from 'next/navigation'
import {ArrowLeft,RefreshCw,UserPlus} from 'lucide-react'
import {authClient} from '../auth/client'
import Submit from '../auth/Submit'
import './people.css'
import Live from './Live'

const groups = [
 ['received','Requests','accept','decline','block'],
 ['connected','Connections','remove','block'],
 ['sent','Sent requests','cancel','block'],
 ['blocked','Blocked','unblock']
]
type Person={ref:string,handle:string,label:string,relation:string}
const feedback:Record<string,string>={
 request:'Request sent.',accept:'Connection accepted.',decline:'Request declined.',
 remove:'Connection removed.',cancel:'Request cancelled.',block:'Blocked. Existing connections and requests were removed.',
 unblock:'Unblocked. Send a new request to reconnect.',limited:'Ten attempts in the past hour. Try later.',
 unavailable:'Request unavailable. Check the handle and your existing connections.',
 invalid:'Enter a valid handle.',failed:'Could not update connections. Refresh and retry.'
}
async function change(form:FormData){
 'use server'
 const handle=String(form.get('handle')??'').trim().replace(/^@/,'').toLowerCase()
 const action=String(form.get('action')??'')
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const {data,error}=await client.rpc('mono_connect',{handle,action})
 const result=error?'failed':data==='ok'?action:data
 redirect('/people?result='+encodeURIComponent(result))
}

export default async function People({searchParams}:{searchParams:Promise<{result?:string,ref?:string}>}){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const profile=await client.from('profiles').select('username').eq('id',user.id).maybeSingle()
 if(!profile.data)redirect('/account')
 const {data,error}=await client.rpc('mono_directory')
 const people:Person[]=data??[]
 const {result,ref}=await searchParams
 const handle=ref?(await client.rpc('mono_card',{ref}).maybeSingle<{username:string}>()).data?.username:''
 return <main className="people">
  <div className="directory">
   <header><Link href="/chats"><ArrowLeft/> @{profile.data.username}</Link>
   <strong>MONO<span>.</span></strong><a href="/people" aria-label="Refresh"><RefreshCw/></a></header>
   <h1>People</h1><Live/>
   <p>Send a private connection request using an exact handle.</p>
   <form className="invite" action={change}>
    <input name="action" type="hidden" value="request"/>
    <label><UserPlus/><input aria-label="Handle" name="handle" defaultValue={typeof handle==="string"?handle:""} placeholder="@handle" autoComplete="off" autoCapitalize="none" maxLength={25} required/></label>
    <Submit title="Send request"/>
   </form>
   {result&&Object.hasOwn(feedback,result)&&<p className="safety" role="status">{feedback[result]}</p>}
   {error?<p role="alert">Unable to load people. Refresh to retry.</p>:groups.map(([key,title,...actions])=>{
    const rows=people.filter(p=>p.relation===key)
    if(!rows.length&&key!=='connected')return null
    return <section key={key}><h2>{title} <small>{rows.length}</small></h2>
     {!rows.length&&<p>Accepted requests will appear here.</p>}
     {rows.map(p=><div key={p.handle} className="contact">
      <div><b>{p.label}</b><p>@{p.handle}</p></div>
      {key==='connected'&&<Link href={'/chats?with='+p.ref}>Chat ↗</Link>}
      <form action={change}>
       <input type="hidden" name="handle" value={p.handle}/>
       {actions.map(action=><button key={action} className={action==='accept'?'action':''} name="action" value={action}>{action}</button>)}
      </form>
     </div>)}
    </section>
   })}
  </div>
 </main>
}
