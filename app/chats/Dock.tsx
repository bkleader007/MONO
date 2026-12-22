'use client'
import Link from 'next/link'
import {useEffect,useRef,useState} from 'react'
import {Search,UserPlus,Settings} from 'lucide-react'
import {findProfile} from './actions'
import {Portrait,State,safe,type Contact} from './Activity'
import Live from '../people/Live'

export default function Dock({photo,myRef,contacts,name,username,selected}:{myRef:string,photo?:string,contacts:Contact[],name:string,username:string,selected?:string}){
 const input=useRef<HTMLInputElement>(null)
 const [text,set]=useState('')
 const term=text.trim().replace(/^@/,'').toLowerCase()
 const rows=contacts.filter(p=>[p.label,p.handle].some(s=>s.toLowerCase().includes(term)))
 useEffect(()=>{
  function focus(e:KeyboardEvent){
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&input.current?.offsetWidth){
    e.preventDefault();input.current.select()
   }
  }
  window.addEventListener('keydown',focus)
  return ()=>window.removeEventListener('keydown',focus)
 },[])
 return <aside className="chatDock">
  <header><Link href="/chats"><strong>MONO<span>.</span></strong></Link><Link aria-label="New connection" href="/people"><UserPlus/></Link></header>
  <label><Search/><input type="search" ref={input} value={text} onChange={e=>set(e.target.value)} aria-label="Search chats" placeholder="Search chats"/><small>⌘ K</small></label>
  <div className="dockTitle"><h2>Chats</h2><Live standard/></div>
  <section>
   {rows.map(c=><Link key={c.handle} className="hubRow" aria-current={selected===c.handle?'page':undefined} href={'/chats?with='+c.ref}>
    <span className="face"><Portrait name={c.label} photo={c.portrait}/><State id={c.ref}/></span>
    <div className="snippet"><b>{c.label}</b><p>{c.preview?(c.mine?'You: ':'')+safe(c.preview):'@'+c.handle}</p></div>
    <div className="counts">{c.stamp&&<small suppressHydrationWarning>{new Date(c.stamp).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small>}
    {c.unread>0&&<span aria-label={c.unread+' unread'}>{c.unread>99?'99+':c.unread}</span>}</div></Link>)}
   {!rows.length&&<p className="unavailable">{term?'No matching chats':'No connections yet'}</p>}
   {/^[a-z][a-z0-9_]{2,23}$/.test(term)&&<form action={findProfile}><button className="hubBtn" name="lookup" value={term}>View @{term}</button></form>}
   <Link className="hubBtn" href="/people">People & requests</Link>
  </section>
  <footer><Link className="hubRow" href={'/chats?profile='+myRef}><Portrait name={name} photo={photo}/><div><b>{name}</b><p>@{username}</p></div></Link><Link href="/account" aria-label="Account"><Settings/></Link></footer>
 </aside>
}
