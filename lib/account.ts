export function profileFields(name:string,handle:string){
 const display_name=name.normalize('NFC').trim()
 const username=handle.trim().replace(/^@/,'').toLowerCase()
 if(!/^[a-z][a-z0-9_]{2,23}$/.test(username)||['admin','mono','support','moderator','security','monosupport','mono_support'].includes(username))return null
 if(!display_name||Array.from(display_name).length>48||/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(display_name))return null
 return {username,display_name}
}
export function validEmail(email:string){
 return email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// Keep account existence and provider internals out of public responses.
export function authFailure(error:unknown,mode:string){
 const {code,status}=(error??{}) as {code?:string,status?:number}
 if(code==='over_email_send_rate_limit')return 'mail-limit'
 if(code==='over_request_rate_limit'||status===429)return 'throttled'
 if(mode==='join'&&code==='email_address_invalid')return 'recipient'
 if(mode==='join'&&code==='weak_password')return 'weak'
 if(mode==='join'&&code==='signup_disabled')return 'closed'
 if(status&&status>=500)return 'service'
 return 'failed'
}
