import {authClient} from '../../auth/client'
import {createClient} from '@supabase/supabase-js'

export const dynamic='force-dynamic'
export async function GET(req:Request){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)return new Response(null,{status:401})
 const {data:{session}}=await client.auth.getSession()
 if(!session)return new Response(null,{status:401})
 const realtime=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
   auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
 })
 await realtime.realtime.setAuth(session.access_token)
 const channel=realtime.channel('mono:people:'+user.id,{config:{private:true}})
 let close=()=>{}
 const stream=new ReadableStream({
   start(controller){
     let ended=false
     const send=(text:string)=>{if(!ended)controller.enqueue(new TextEncoder().encode(text+'\n\n'))}
     const beat=setInterval(()=>send(': heartbeat'),15000)
     const lifetime=setTimeout(()=>close(),55000)
     close=()=>{
       if(ended)return
       ended=true
       clearTimeout(lifetime);clearInterval(beat)
       req.signal.removeEventListener('abort',close)
       void realtime.removeChannel(channel).finally(()=>realtime.realtime.disconnect())
       try{controller.close()}catch{/* Browser disconnected */ }
     }
     if(req.signal.aborted){close();return}
     req.signal.addEventListener('abort',close,{once:true})
     send('retry: 3000')
     channel.on('broadcast',{event:'composing'},({payload})=>{
       if(new URL(req.url).searchParams.has('standard')&&typeof payload?.ref==='string')send('event: composing\ndata: '+JSON.stringify(payload.ref))
     }).on('broadcast',{event:'activity'},({payload})=>{
       if(new URL(req.url).searchParams.has('pilot'))send('event: activity\ndata: '+JSON.stringify(payload))
     }).on('broadcast',{event:'changed'},()=>send('data: changed')).subscribe(state=>{
       if(state==='SUBSCRIBED')send('data: ready')
       else if(state==='CHANNEL_ERROR'||state==='TIMED_OUT'||state==='CLOSED')close()
     })
   },
   cancel(){close()}
 })
 return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no'}})
}
