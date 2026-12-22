import {generateKey,readPrivateKey,decryptKey} from 'openpgp'

export async function provision(passphrase:string){
 if(passphrase.trim().length<14)throw Error('Passphrase too short')
 const pair=await generateKey({type:'curve25519',userIDs:[{name:'MONO pilot'}],passphrase,format:'armored'})
 return {secret:pair.privateKey,armor:pair.publicKey}
}
export async function unlock(secret:string,passphrase:string){
 const privateKey=await readPrivateKey({armoredKey:secret})
 if(privateKey.isDecrypted())throw Error('Invalid vault')
 return decryptKey({privateKey,passphrase})
}
