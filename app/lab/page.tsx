import {authClient} from '../auth/client'
import {redirect} from 'next/navigation'
import Lab from './Lab'
import './lab.css'
export default async function Page(){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 return <Lab/>
}
