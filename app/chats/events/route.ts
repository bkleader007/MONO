import {authClient} from '../../auth/client'
import {checkText} from '../../../lib/safety'
import {after} from 'next/server'
import {notify} from '../../../lib/web-push'
export async function POST(req:Request){
 const reject=()=>Response.json(null,{status:403})
 if(req.headers.get('origin')!==(process.env.APP_ORIGIN||new URL(req.url).origin)||
 req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length'))>16000)return reject()
 const input=await req.json().catch(()=>null)
 if(!input||!['pulse','typing','ack','send','react','read','post'].includes(input.op))return reject()
 const {op,ref,args}=input
 if(op==='send'&&(typeof args?.body!=='string'||args.body.length>1500||checkText(args.body,'chat').level!=='pass'))return reject()
 const client=await authClient()
 if(op==='post'){
  if(typeof args?.body!=='string'||Array.from(args.body).length>280||checkText(args.body,'note').level!=='pass')return reject()
  const {data,error}=await client.rpc('mono_post_note',{content:args.body,request_id:args.id})
  return error?reject():Response.json(data)
 }
 const {data,error}=op==='pulse'?await client.rpc('mono_pulse'):await client.rpc('mono_chat',{ref,op,args})
 if(op==='pulse'&&!error&&data===null)return Response.json(null,{status:401})
 if(op==='send'&&!error&&Array.isArray(data)&&process.env.MONO_VAPID_KEY&&process.env.MONO_PUSH_WRAP&&process.env.MONO_PUSH_SUBJECT){
  after(async()=>{
   const targets=await client.rpc('mono_dispatch',{ref,message_id:args.mid})
   if(Array.isArray(targets.data)){
    const results=await Promise.allSettled(targets.data.map((token:string)=>notify(token,ref)))
    if(results.some(result=>result.status==='rejected'))console.warn('MONO push delivery failed')
   }
  })
 }
 return error||data===null?reject():Response.json(data,{headers:{'Cache-Control':'private, no-store'}})
}
