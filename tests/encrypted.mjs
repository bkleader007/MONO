import test from 'node:test'
import assert from 'node:assert/strict'
import {makeIdentity,seal,openPacket} from '../lib/lab-crypto.ts'
test('signed encrypted delivery with separate endpoints',async()=>{
 const a=await makeIdentity(),b=await makeIdentity(),other=await makeIdentity()
 const id=crypto.randomUUID(),text='শুভ সকাল • MONO private example'
 const bytes=await seal('room',a.privateKey,b.publicKey,id,text)
 assert.equal(Buffer.from(bytes).includes(Buffer.from(text)),false)
 const received=await openPacket('room',b.privateKey,a.publicKey,bytes)
 assert.equal(received.body,text)
 assert.equal(received.id,id)
 const receipt=await seal('room',b.privateKey,a.publicKey,id,'','receipt')
 assert.equal((await openPacket('room',a.privateKey,b.publicKey,receipt)).kind,'receipt')
 await assert.rejects(openPacket('room',other.privateKey,a.publicKey,bytes))
 await assert.rejects(openPacket('room',b.privateKey,other.publicKey,bytes))
 await assert.rejects(openPacket('different',b.privateKey,a.publicKey,bytes))
})
import {provision,unlock} from '../lib/pilot-key.ts'
test('passphrase protected identity and sender history',async()=>{
 const password=crypto.randomUUID()
 const vault=await provision(password)
 await assert.rejects(unlock(vault.secret,crypto.randomUUID()))
 const own=await unlock(vault.secret,password)
 const second=await makeIdentity()
 const packet=await seal('thread',own,second.publicKey,crypto.randomUUID(),'বাংলা test')
 assert.equal((await openPacket('thread',own,second.publicKey,packet,true)).body,'বাংলা test')
 assert.equal((await openPacket('thread',second.privateKey,own.toPublic(),packet)).body,'বাংলা test')
})
test('reply binds the original author and id inside the encrypted packet',async()=>{
 const a=await makeIdentity(),b=await makeIdentity()
 const ref={from:b.publicKey.getFingerprint(),id:crypto.randomUUID()}
 const bytes=await seal('room',a.privateKey,b.publicKey,crypto.randomUUID(),'reply','text',ref)
 assert.equal(Buffer.from(bytes).includes(Buffer.from(ref.id)),false)
 assert.deepEqual((await openPacket('room',b.privateKey,a.publicKey,bytes)).reply,ref)
 const bad=await seal('room',a.privateKey,b.publicKey,crypto.randomUUID(),'reply','text',{...ref,from:'unknown'})
 await assert.rejects(openPacket('room',b.privateKey,a.publicKey,bad),/Invalid reply/)
})
