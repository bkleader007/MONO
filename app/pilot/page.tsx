import {redirect} from 'next/navigation'
import {authClient} from '../auth/client'
import Pilot from './Pilot'
import './pilot.css'
export default async function Page({searchParams}:{searchParams:Promise<{with?:string}>}){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const ref=(await searchParams).with
 const {data,error}=await client.rpc('mono_directory')
 const contacts=(data??[]).filter((p:{relation:string})=>p.relation==='connected')
 const handle=contacts.find((p:{ref:string})=>p.ref===ref)?.handle
 if(error)redirect('/people')
 if(ref&&!handle)redirect('/pilot')
 return <Pilot key={user.id} owner={user.id} handle={handle} contacts={contacts}/>
}

