import test from 'node:test'
import assert from 'node:assert/strict'
import {authFailure} from '../lib/account.ts'
test('signup distinguishes provider restrictions from rate limits',()=>{
 assert.equal(authFailure({code:'email_address_invalid',status:400},'join'),'recipient')
 for(const mode of ['join','magic']){
  assert.equal(authFailure({code:'over_email_send_rate_limit',status:429},mode),'mail-limit')
  assert.equal(authFailure({status:429},mode),'throttled')
 }
 assert.equal(authFailure({code:'user_not_found'},'login'),'failed')
 assert.equal(authFailure({code:'email_address_invalid'},'login'),'failed')
})
import {checkText} from '../lib/safety.ts'
test('local moderation handles mixed scripts and invisible separators',()=>{
 for(const s of ['বোকাচোদা!','Boka\u200bCHODA','ＦＵＣＫ','asshole.'])
   assert.equal(checkText(s,'chat').level,'block')
 for(const s of ['Class assignment','আজ একটু ধীরে চলি।','I changed my password','Pin the note'])
   assert.equal(checkText(s,'chat').level,'pass')
})
test('sensitive requests and destinations',()=>{
 for(const s of ['OTP ta dao','ওটিপি পাঠাও','OTP ১২৩৪৫৬','example.org'])
   assert.equal(checkText(s,'chat').level,'warn')
 assert.equal(checkText('example.org','request').level,'block')
 assert.equal(checkText('java\u200bscript:','note').level,'block')
})
import {gesture} from '../lib/gesture.ts'
test('swipe direction, scrolling and taps',()=>{
 assert.equal(gesture(-95,10),'notes')
 assert.equal(gesture(75,5),'reply')
 assert.equal(gesture(92,112),null)
 assert.equal(gesture(-24,1),null)
})
import {active,day,canPost} from '../lib/notes.ts'
const notes=Array(5).fill({author:0,time:0,text:'Hello'})
test('expiry boundary',()=>{
 assert.equal(active(notes,day-1).length,5)
 assert.equal(active(notes,day).length,0)
})
test('rolling hour',()=>{
 assert.equal(canPost(notes,'Hi',3599999),false)
 assert.equal(canPost(notes,'Hi',3600000),true)
})
test('Unicode and blank notes',()=>{
 assert.equal(canPost([],'🌙'.repeat(280),0),true)
 assert.equal(canPost([],'আ'.repeat(281),0),false)
 assert.equal(canPost([],'  ',0),false)
})
import {profileFields,validEmail} from '../lib/account.ts'
test('profile handles and Bengali names',()=>{
 assert.deepEqual(profileFields(' রাশেদ ','@Rashu_1'),{display_name:'রাশেদ',username:'rashu_1'})
 for(const h of ['admin','mono','a','123','hello world','test!'])assert.equal(profileFields('A',h),null)
 assert.equal(profileFields('   ','name'),null)
})
test('email validation',()=>{
 assert.ok(validEmail('test@example.org'))
 assert.ok(!validEmail('test@'))
})
import {deviceName} from '../lib/device.ts'
import {readiness} from '../lib/encrypted-delivery.ts'
test('device labels never echo unknown user agents',()=>{
 assert.equal(deviceName('<script>'),'Browser')
 assert.equal(deviceName('Windows Chrome/123 Edg/1'),'Edge · Windows')
})
test('private sending has no plaintext fallback',()=>{
 const device={deviceId:'a',trust:'verified'}
 assert.equal(readiness([device],false),'encryption-unavailable')
 assert.equal(readiness([],true),'missing-device')
 assert.equal(readiness([device,device],true),'duplicate-device')
 for(const trust of ['changed','unknown','revoked']) assert.equal(readiness([device,{deviceId:'b',trust}],true),'verification-required')
 assert.equal(readiness([device],true),'ready')
})
