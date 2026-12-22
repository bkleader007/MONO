'use server'
import {redirect} from 'next/navigation'
import {authClient} from './client'
import {authFailure,profileFields,validEmail} from '../../lib/account'

export async function authenticate(form:FormData){
 const mode=String(form.get('mode'))
 const email=String(form.get('email')??'').trim()
 const password=String(form.get('password')??'')
 const fail=(reason:string):never=>redirect('/login?mode='+encodeURIComponent(mode)+'&result='+reason)
 if(!validEmail(email)||!['login','join','magic','reset'].includes(mode))return fail('invalid')
 if(mode!=='magic'&&mode!=='reset'&&(!password||password.length>256||(mode==='join'&&password.length<12)))return fail('password')
 const client=await authClient()
 const emailRedirectTo=new URL('/auth/callback',process.env.APP_ORIGIN!).href
 let signedIn=false
 try{
   if(mode==='reset'){
     const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:emailRedirectTo})
     if(error&&(!error.status||error.status>=500||error.status===429))throw error
   }else if(mode==='magic'){
     const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo}})
     if(error&&(!error.status||error.status>=500||error.status===429))throw error
   }else if(mode==='join'){
     const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo}})
     if(error&&error.code!=='user_already_exists')throw error
     signedIn=!!data.session
   }else{
     const {error}=await client.auth.signInWithPassword({email,password})
     if(error)throw error
   }
 }catch(error){return fail(authFailure(error,mode))}
 if(mode==='login'||signedIn)redirect('/chats')
 return fail('sent')
}
export async function saveProfile(form:FormData){
 const client=await authClient()
 const {data:{user}}=await client.auth.getUser()
 if(!user)redirect('/login')
 const fields=profileFields(String(form.get('name')??''),String(form.get('handle')??''))
 if(!fields)redirect('/account?result=invalid')
 const {error}=await client.from('profiles').insert({id:user.id,...fields})
 if(error)redirect('/account?result='+(error.code==='23505'?'taken':'failed'))
 redirect('/chats')
}
export async function logout(){
 const client=await authClient()
 const {error}=await client.auth.signOut({scope:'local'})
 if(error)redirect('/account?result=logout')
 redirect('/login')
}

export async function completeRecovery(token:string,password:string){
 if(typeof token!=='string'||typeof password!=='string'||!/^[a-zA-Z0-9_-]{20,256}$/.test(token)||password.length<12||password.length>256)return 'failed'
 const client=await authClient()
 const verified=await client.auth.verifyOtp({token_hash:token,type:'recovery'})
 if(verified.error||!verified.data.session)return 'failed'
 const {error}=await client.auth.updateUser({password})
 if(error)await client.auth.signOut({scope:'local'})
 return error?'failed':'done'
}
