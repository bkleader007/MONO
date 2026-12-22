'use server'
import {authClient} from '../auth/client'

export async function signal(peer:string,mine:string,theirs:string,typing:boolean){
 const client=await authClient()
 await client.rpc('mono_signal',{peer,mine,theirs,typing})
}

export async function pilot(owner:string,call:
 {kind:'device',key?:string,previous?:string|null}|
 {kind:'thread',handle:string,mine:string,theirs?:string,id?:string,packet?:string}){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user||user.id!==owner)return {ok:false as const}
 const {data,error}=call.kind==='device'?
  await client.rpc('mono_device',{new_key:call.key??null,previous:call.previous??null}):
  await client.rpc('mono_thread',{handle:call.handle,mine:call.mine,theirs:call.theirs??null,mid:call.id??null,packet:call.packet??null})
 if(error||!data)return {ok:false as const}
 return {ok:true as const,data}
}
