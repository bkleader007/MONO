import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {generateKeyPairSync,randomBytes,verify} from 'node:crypto'
import {authorization,sealEndpoint,openEndpoint,endpointUrl} from '../lib/web-push.ts'
import manifest from '../app/manifest.ts'

test('offline shell excludes session responses, callbacks and submissions',async()=>{
 const handlers={},assets=new Set()
 const self={location:{origin:'https://mono.test'},addEventListener:(key,fn)=>handlers[key]=fn,skipWaiting:()=>{}}
 const cache={addAll:async paths=>paths.forEach(p=>assets.add(p)),match:p=>assets.has(p)?p:null}
 vm.runInNewContext(readFileSync('public/sw.js','utf8'),{self,URL,Response,caches:{open:async()=>cache},fetch:async()=>{throw Error('offline')}})
 let ready
 handlers.install({waitUntil:p=>ready=p});await ready
 assert.deepEqual([...assets].sort(),['/mono-180.png','/mono-192.png','/mono-512.png','/offline.html'])
 function request(path,mode='navigate',method='GET'){
  let result
  handlers.fetch({request:{url:new URL(path,self.location.origin).href,mode,method},respondWith:r=>result=r})
  return result
 }
 assert.equal(await request('/chats?with=example'),'/offline.html')
 assert.equal(request('/auth/callback?code=test'),undefined)
 assert.equal(request('/chats/events','cors','POST'),undefined)
 assert.equal(request('/people/events','cors'),undefined)
 assert.equal(request('https://other.test'),undefined)
 for(const icon of manifest().icons){
  const png=readFileSync('public'+icon.src)
  assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes)
 }
})
test('push credentials are scoped to the recipient and provider',()=>{
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
 process.env.MONO_VAPID_KEY=pair.privateKey.export({type:'pkcs8',format:'der'}).toString('base64')
 process.env.MONO_PUSH_WRAP=randomBytes(32).toString('base64')
 process.env.MONO_PUSH_SUBJECT='https://mono.test'
 const endpoint='https://fcm.googleapis.com/test'
 const token=sealEndpoint(endpoint,'member')
 assert.equal(openEndpoint(token,'member').href,endpoint)
 assert.throws(()=>openEndpoint(token,'other'))
 assert.throws(()=>endpointUrl('https://other.test'))
 const auth=authorization(new URL(endpoint).origin)
 const [header,payload,sig]=auth.split('t=')[1].split(',')[0].split('.')
 assert.equal(JSON.parse(Buffer.from(payload,'base64url')).aud,new URL(endpoint).origin)
 assert.ok(verify('sha256',Buffer.from(header+'.'+payload),{key:pair.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))
})
