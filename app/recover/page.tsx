'use client'
import {useEffect,useState} from 'react'
import {completeRecovery} from '../auth/actions'
import Submit from '../auth/Submit'
import Link from 'next/link'
export default function Recover(){
 const [token,setToken]=useState('')
 const [error,setError]=useState('')
 useEffect(()=>{
  const hash=new URLSearchParams(location.hash.slice(1)).get('token_hash')
  if(hash&&/^[a-zA-Z0-9_-]{20,256}$/.test(hash)){
   setToken(hash);history.replaceState(null,'',location.pathname)
  }else if(location.hash)setError('Invalid link.')
 },[])
 return <main className="gate single"><div className="panel">
 <strong>MONO<span>.</span></strong><h2>Reset password</h2>
 {token?<form action={async form=>{
  if(form.get('password')!==form.get('repeat'))return setError('Passwords do not match.')
  const result=await completeRecovery(token,String(form.get('password')))
  if(result==='done')location.replace('/account')
  else {setToken('');setError('Reset failed. Request a new link and try again.')}
 }}>
 <p>This changes your account password only. Your chat passphrase stays the same.</p>
 <label><input type="password" name="password" required minLength={12} maxLength={256} autoComplete="new-password" placeholder="New password, 12+ characters"/></label>
 <label><input type="password" name="repeat" required minLength={12} maxLength={256} autoComplete="new-password" placeholder="Repeat password"/></label>
 <Submit title="Update password"/></form>:<Link href="/login?mode=reset">Request a fresh reset link</Link>}
 {error&&<p role="alert">{error}</p>}
 </div></main>
}
