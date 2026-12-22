import {authenticate} from '../auth/actions'
import {authClient} from '../auth/client'
import {redirect} from 'next/navigation'
import Submit from '../auth/Submit'
import Link from 'next/link'
import {ArrowUpRight,Mail,LockKeyhole} from 'lucide-react'

const messages:Record<string,string>={
 'mail-limit':'Email sending is temporarily paused. The service reached its email limit. Please wait before requesting another link.',
 throttled:'Too many requests. Wait before trying again.',
 recipient:'The email provider rejected this address. Check the spelling. This test environment may restrict recipients.',
 weak:'Choose a stronger password that you have not used elsewhere.',
 closed:'New registrations are currently closed.',
 service:'The sign-in service is temporarily unavailable. Try again later.',
 invalid:'Enter a valid email address.',
 password:'Choose a password with 12–256 characters.',
 failed:'Could not complete the request. Check your details or try again later.',
 sent:'If eligible, check your inbox. Open the link in this browser to continue.',
 expired:'This link could not be verified. Request another in the same browser.'
}
export default async function Login({searchParams}:{searchParams:Promise<{mode?:string,result?:string}>}){
 const {mode,result}=await searchParams
 const client=await authClient()
 if((await client.auth.getUser()).data.user)redirect('/account')
 const join=mode==='join',magic=mode==='magic',reset=mode==='reset'
 return <main className="gate">
  <div className="poster"><strong>MONO<span>.</span></strong>
   <div><small>01 / CONVERSATIONS</small><h1>Less noise.<br/><em>More connection.</em></h1></div>
   <Link href="/demo">Explore the local demo <ArrowUpRight/></Link>
  </div>
  <div className="panel"><form action={authenticate}>
   <small>MONO / ACCOUNT</small>
   <h2>{join?'Create account':reset?'Reset password':magic?'Magic link':'Welcome back'}</h2>
   <p>{join?'Set up your profile after signing up.':reset?'We’ll email a link if your account is eligible.':magic?'Get a sign-in link for your existing account.':'Sign in to your account.'}</p>
   <input type="hidden" name="mode" value={join?'join':reset?'reset':magic?'magic':'login'}/>
   <label><Mail/><input type="email" name="email" aria-label="Email" placeholder="Email address" autoComplete="email" required maxLength={254}/></label>
   {!magic&&!reset&&<label><LockKeyhole/><input type="password" aria-label="Password" name="password" required minLength={join?12:1} maxLength={256} placeholder={join?'Password · 12+ characters':'Password'} autoComplete={join?'new-password':'current-password'}/></label>}
   {result&&Object.hasOwn(messages,result)&&<p role="status">{messages[result]}</p>}
   <Submit title={join?'Create account':reset?'Send reset link':magic?'Email me a link':'Sign in'}/>
   {!join&&!magic&&!reset&&<Link href="/login?mode=reset">Forgot password?</Link>}
   <Link href={magic||reset?'/login':'/login?mode=magic'}>{magic||reset?'Use password':'Use a magic link'}</Link>
   <Link href={join?'/login':'/login?mode=join'}>{join?'Already registered? Sign in':'Create account'}</Link>
  </form></div>
 </main>
}
