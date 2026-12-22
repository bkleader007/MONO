import {createServerClient} from '@supabase/ssr'
import {NextResponse,type NextRequest} from 'next/server'
export async function proxy(request:NextRequest){
 let response=NextResponse.next({request})
 const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{
  cookies:{
   getAll:()=>request.cookies.getAll(),
   setAll(entries){
    for(const {name,value} of entries)request.cookies.set(name,value)
    response=NextResponse.next({request})
    for(const {name,value,options} of entries)response.cookies.set(name,value,{...options,httpOnly:true,sameSite:'lax',secure:process.env.APP_ORIGIN?.startsWith('https://')})
   }
  }
 })
 await client.auth.getClaims()
 response.headers.set('Cache-Control','private, no-store')
 return response
}
export const config={matcher:['/login','/account/:path*','/device/:path*','/recover','/auth/:path*','/people/:path*','/chats/:path*','/security','/lab','/pilot']}

