import {readFileSync,appendFileSync} from 'node:fs'
import {randomBytes,generateKeyPairSync} from 'node:crypto'
const path=new URL('../.env.local',import.meta.url)
const env=readFileSync(path,'utf8')
if(/^\s*(?:export\s+)?MONO_(VAPID_KEY|PUSH_WRAP)\s*=/m.test(env)){
 console.error('Existing push settings detected. No keys changed.')
 process.exitCode=1
}else{
 const pair=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
 const key=pair.privateKey.export({type:'pkcs8',format:'der'}).toString('base64')
 appendFileSync(path,'\nMONO_VAPID_KEY='+key+'\nMONO_PUSH_WRAP='+randomBytes(32).toString('base64')+'\n')
 console.log('Push keys generated in .env.local. Keep this file private.')
}
