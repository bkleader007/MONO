import {authClient} from '../client'
import {NextResponse} from 'next/server'
export async function GET(req:Request){
 const code=new URL(req.url).searchParams.get('code')
 let ok=false
 if(code){
   const client=await authClient()
   const {error}=await client.auth.exchangeCodeForSession(code)
   ok=!error
 }
 const response=NextResponse.redirect(new URL(ok?'/account':'/login?result=expired',process.env.APP_ORIGIN!),303)
 response.headers.set('Cache-Control','private, no-store')
 response.headers.set('Referrer-Policy','no-referrer')
 return response
}
