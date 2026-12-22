import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {emails,render} from '../supabase/mail.mjs'
for(const mail of emails)test(mail[0]+' template',()=>{
 const html=readFileSync(new URL('../supabase/templates/'+mail[0]+'.html',import.meta.url),'utf8')
 assert.equal(html,render(mail))
 assert.equal(html.match(/href=/g).length,1)
 assert.ok(html.includes(mail[0]==='recovery'?'{{ .SiteURL }}/recover#token_hash={{ .TokenHash }}':'{{ .ConfirmationURL }}'))
 assert.doesNotMatch(render(mail,true),/{{|https?:/)
 assert.doesNotMatch(html,/<script|<img|<form/i)
})
