import {emails,render} from './mail.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const base=new URL('./templates/',import.meta.url)
mkdirSync(base,{recursive:true})
for(const mail of emails)writeFileSync(new URL(mail[0]+'.html',base),render(mail))
writeFileSync(new URL('subjects.json',base),JSON.stringify(Object.fromEntries(emails.map(([id,s])=>[id,s])),null,2))
