import {authClient} from '../../auth/client'
import {notify,sealEndpoint} from '../../../lib/web-push'
export async function POST(req:Request){
 const deny=()=>Response.json(null,{status:403})
 if(req.headers.get('origin')!==(process.env.APP_ORIGIN||new URL(req.url).origin)||
 req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length'))>5000)return deny()
 const body=await req.json().catch(()=>null)
 if(!body||!['enable','disable','test'].includes(body.action))return deny()
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)return deny()
 const {data}=await client.from('profiles').select('public_ref').eq('id',user.id).single()
 if(!data)return deny()
 try{
  if(body.action==='test'){
   const {data:sealed,error}=await client.rpc('mono_test_alert')
   if(error)return deny()
   if(!sealed)return Response.json(null,{status:429})
   try{
    await notify(sealed,data.public_ref)
    return Response.json({accepted:true},{headers:{'Cache-Control':'no-store'}})
   }catch{return Response.json(null,{status:502})}
  }
  const token=body.action==='enable'?sealEndpoint(body.endpoint,data.public_ref):null
  const result=await client.rpc('mono_alerts',{action:body.action,token,muted:body.quiet===true})
  if(result.error||!result.data)return deny()
  return Response.json(result.data,{headers:{'Cache-Control':'no-store'}})
 }catch{return deny()}
}
