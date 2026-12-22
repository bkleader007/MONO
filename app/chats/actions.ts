'use server'
import {redirect} from 'next/navigation'
import {authClient} from '../auth/client'


export async function findProfile(form:FormData){
 const client=await authClient()
 const lookup=String(form.get('lookup')??'').trim().toLowerCase()
 const {data}=await client.rpc('mono_card',{lookup}).maybeSingle<{public_ref:string}>()
 redirect('/chats?profile='+(data?.public_ref??'unavailable'))
}
