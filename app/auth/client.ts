import {cookies,headers} from 'next/headers'
import {createServerClient} from '@supabase/ssr'

export async function authClient(){
 const jar=await cookies()
 const agent=(await headers()).get('user-agent')?.slice(0,400)
 return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
   global:{headers:{'User-Agent':agent||'MONO'}},
   cookies:{
     getAll:()=>jar.getAll(),
     setAll(entries){
       for(const {name,value,options} of entries){
         try{jar.set(name,value,{...options,httpOnly:true,sameSite:'lax',secure:process.env.APP_ORIGIN?.startsWith('https://')})}
         catch{ /* Server components cannot write. The proxy handles refresh. */ }
       }
     }
   }
 })
}
