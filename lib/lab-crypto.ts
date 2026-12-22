import {generateKey,createMessage,readMessage,encrypt,decrypt,type PrivateKey,type PublicKey} from 'openpgp'

export function makeIdentity(){
 return generateKey({type:'curve25519',userIDs:[{name:'MONO temporary device'}],format:'object'})
}
export type Quote={id:string,from:string}
type Packet={v:1,room:string,from:string,to:string,id:string,kind:'text'|'receipt',body:string,reply?:Quote}
export async function seal(room:string,own:PrivateKey,peer:PublicKey,id:string,body:string,kind:Packet['kind']='text',reply?:Quote){
 const payload:Packet={v:1,room,from:own.getFingerprint(),to:peer.getFingerprint(),id,kind,body,reply}
 const message=await createMessage({text:JSON.stringify(payload)})
 return encrypt({message,encryptionKeys:[peer,own.toPublic()],signingKeys:own,format:'binary'})
}
export async function openPacket(room:string,own:PrivateKey,peer:PublicKey,bytes:Uint8Array,outgoing=false){
 if(bytes.length>32768)throw Error('Oversized packet')
 const message=await readMessage({binaryMessage:bytes})
 const sender=outgoing?own.toPublic():peer
 const receiver=outgoing?peer:own
 const result=await decrypt({message,decryptionKeys:own,verificationKeys:sender,expectSigned:true,format:'utf8'})
 await result.signatures[0].verified
 const p:Packet=JSON.parse(result.data)
 if(p.reply!==undefined&&(!p.reply||typeof p.reply.id!=='string'||p.reply.id.length!==36||![p.from,p.to].includes(p.reply.from)))throw Error('Invalid reply')
 if(p.v!==1||p.room!==room||p.to!==receiver.getFingerprint()||p.from!==sender.getFingerprint()||
    typeof p.id!=='string'||p.id.length!==36||typeof p.body!=='string'||p.body.length>1500||
    !['text','receipt'].includes(p.kind))throw Error('Unexpected packet')
 return p
}
