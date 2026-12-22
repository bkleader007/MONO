import Link from 'next/link'
import {redirect} from 'next/navigation'
import {MessageSquare,Settings,ArrowLeft,UserRound} from 'lucide-react'
import {authClient} from '../auth/client'
import {profileFields} from '../../lib/account'
import Notes,{type FeedNote} from './Notes'
import Standard from './Standard'
import {Activity,Portrait,type Contact} from './Activity'
import PhotoEditor from './PhotoEditor'
import {checkText} from '../../lib/safety'
import Dock from './Dock'

import './style.css'

const tags=['Open to talk','Chilling','Focusing','In transit']
async function update(form:FormData){
 'use server'
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const fields=profileFields(String(form.get('name')??''),String(form.get('username')??''))
 const bio=String(form.get('bio')??'').trim()
 const portrait=String(form.get('portrait')??'')||null
 if(bio.length>160||(bio&&checkText(bio,'request').level!=='pass')||(portrait&&(!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(portrait)||portrait.length>40000)))redirect('/chats?edit=error')
 const status_tag=String(form.get('status'))
 if(!fields||!tags.includes(status_tag))redirect('/chats?edit=error')
 const {error}=await client.from('profiles').update({bio,portrait,display_name:fields.display_name,status_tag,discoverable:form.has('visible')}).eq('id',user.id).select('id').single()
 redirect(error?'/chats?edit=error':'/chats?edit=saved')
}
type Person={ref:string,label:string,handle:string,relation:string}
export default async function Chats({searchParams}:{searchParams:Promise<{with?:string,note?:string,profile?:string,edit?:string}>}){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const q=await searchParams
 const [{data:me,error},{data,error:failed},inbox,feed]=await Promise.all([
  client.from('profiles').select('username,display_name,status_tag,discoverable,public_ref,bio,portrait').eq('id',user.id).maybeSingle(),
  client.rpc('mono_directory'),client.rpc('mono_inbox'),client.rpc('mono_notes')])
 if(error||failed||inbox.error)return <main className="hub"><Link href="/chats">Unable to load chats. Retry</Link></main>
 if(!me)redirect('/account')
 const people:Person[]=data??[]
 const contacts:Contact[]=inbox.data??[]
 const items:FeedNote[]|null=feed.data
 const chat=contacts.find(p=>p.ref===q.with)
 if(q.with&&!chat)redirect('/chats')
 const ref=q.edit?me.public_ref:q.profile??chat?.ref??me.public_ref
 const own=ref===me.public_ref
 const profile=own?me:(await client.rpc('mono_identity',{ref})).data as typeof me|null
 const handle=profile?.username
 const rows=chat&&!q.profile&&!q.edit?(await client.rpc('mono_chat',{ref:chat.ref,op:'read'})).data:null
 const relation=people.find(p=>p.handle===handle)?.relation
 const card=profile?<div className="identity">
  <Portrait large name={profile.display_name} photo={profile.portrait}/>
  <h2>{profile.display_name}</h2><p>@{profile.username}</p>
  {profile.bio&&<div className="bio">{profile.bio}</div>}
  <span className="tag">{profile.status_tag}</span>
  {own?<Link className="hubBtn" href="/chats?edit=1">Edit profile</Link>:relation==='connected'?<Link className="hubBtn" href={'/chats?with='+ref}><MessageSquare/> Message</Link>:<Link className="hubBtn" href={'/people?ref='+ref}>{relation?'Manage request':'Connect'}</Link>}
 </div>:<p className="unavailable">Profile unavailable</p>
 const detail=!!(q.profile||q.with||q.edit)
 return <Activity key={me.public_ref}><main className="hub" data-view={detail?'chat':'list'}>
  <Dock photo={me.portrait} myRef={me.public_ref} contacts={contacts} name={me.display_name} username={me.username} selected={chat?.handle}/>
  <article>
   {chat&&profile&&Array.isArray(rows)?<Standard owner={me.public_ref} self={{name:me.display_name,photo:me.portrait}} key={me.public_ref+chat.ref} contact={chat} rows={rows} noteId={q.note} note={items?.find(n=>n.id===q.note&&n.ref===chat.ref&&!n.own)}/>:<>
    <header>{detail&&<Link href="/chats" aria-label="Back to chats"><ArrowLeft/></Link>}<h2>{q.edit?'Edit profile':q.profile?'Profile':'Messages'}</h2></header>
    <section className="hubBody">
     {q.edit?<form action={update}>
      <input type="hidden" name="username" value={me.username}/><small>@{me.username}</small>
      <PhotoEditor current={me.portrait}/>
      <label>Display name<input required name="name" defaultValue={me.display_name} maxLength={48}/></label>
      <label>Bio<textarea name="bio" maxLength={160} defaultValue={me.bio} placeholder="A little about you"/></label>
      <label>Status<select name="status" defaultValue={me.status_tag}>{tags.map(t=><option key={t}>{t}</option>)}</select></label>
      <label><input type="checkbox" name="visible" defaultChecked={me.discoverable}/> Allow signed-in members to view my profile by exact handle</label>
      <p>Connections can see your name, handle and status.</p>
      <button className="hubBtn">Save changes</button>
      {q.edit==='error'&&<p role="alert">Could not save. Check your details.</p>}
      {q.edit==='saved'&&<p role="status">Changes saved.</p>}
     </form>:q.profile?card:q.with?<p>Conversation unavailable.</p>:<div className="welcome">
      <MessageSquare/><h1>Chats</h1><p>{contacts.length?'Choose a conversation or find someone by handle.':'Connect with someone to start chatting.'}</p>
      {contacts.map(c=><Link className="hubBtn" key={c.handle} href={'/chats?with='+c.ref}>{c.label} · @{c.handle}</Link>)}
      <Link className="hubBtn" href="/people">Manage connections</Link>
     </div>}
    </section></>}
  </article>
  <Notes photos={Object.fromEntries([[me.public_ref,me.portrait],...contacts.map(c=>[c.ref,c.portrait])])} items={items} rail={!q.edit&&!q.profile}/>
  {(q.edit||q.profile)&&<aside className="profileRail"><header><UserRound/>{own?'My profile':'Profile'}</header><section>{q.profile?<Link className="hubBtn" href={'/chats?profile='+me.public_ref}>View my profile</Link>:card}</section>
   <footer><Link href="/account"><Settings/> Account settings</Link></footer></aside>}
 </main></Activity>
}
