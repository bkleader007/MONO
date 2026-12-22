import {createCipheriv,createDecipheriv,createPrivateKey,createPublicKey,randomBytes,sign} from 'node:crypto'

function key(){
 return createPrivateKey({key:Buffer.from(process.env.MONO_VAPID_KEY!,'base64'),type:'pkcs8',format:'der'})
}
export function applicationKey(){
 const {x,y}=createPublicKey(key()).export({format:'jwk'})
 return Buffer.concat([Buffer.from([4]),Buffer.from(x!,'base64url'),Buffer.from(y!,'base64url')]).toString('base64url')
}
export function endpointUrl(raw:string){
 const url=new URL(raw)
 const host=url.hostname
 if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.href.length>2950||
 !(host==='fcm.googleapis.com'||host==='updates.push.services.mozilla.com'||host==='web.push.apple.com'||host.endsWith('.push.apple.com')||host.endsWith('.notify.windows.com')))throw Error('Unsupported provider')
 return url
}
export function sealEndpoint(endpoint:string,ref:string){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',Buffer.from(process.env.MONO_PUSH_WRAP!,'base64'),iv)
 cipher.setAAD(Buffer.from(ref))
 const data=Buffer.concat([cipher.update(endpointUrl(endpoint).href,'utf8'),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64url')
}
export function openEndpoint(token:string,ref:string){
 const bytes=Buffer.from(token,'base64url')
 const cipher=createDecipheriv('aes-256-gcm',Buffer.from(process.env.MONO_PUSH_WRAP!,'base64'),bytes.subarray(0,12))
 cipher.setAAD(Buffer.from(ref))
 cipher.setAuthTag(bytes.subarray(12,28))
 return endpointUrl(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8'))
}
export function authorization(origin:string){
 const encode=(value:object)=>Buffer.from(JSON.stringify(value)).toString('base64url')
 const jwt=encode({typ:'JWT',alg:'ES256'})+'.'+encode({aud:origin,exp:Math.floor(Date.now()/1000)+3600,sub:process.env.MONO_PUSH_SUBJECT})
 const signature=sign('sha256',Buffer.from(jwt),{key:key(),dsaEncoding:'ieee-p1363'}).toString('base64url')
 return 'vapid t='+jwt+'.'+signature+', k='+applicationKey()
}
// Payload-free push. Message text and user identifiers never enter the provider request.
export async function notify(token:string,ref:string){
 const url=openEndpoint(token,ref)
 const res=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
  headers:{Authorization:authorization(url.origin),TTL:'60',Urgency:'normal'},body:new Uint8Array(0)})
 if(!res.ok)throw Error('Provider rejected notification')
}
