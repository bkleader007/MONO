// Architecture boundary only. No crypto provider or network transport is enabled.
export type DeviceTrust = 'unknown'|'changed'|'verified'|'revoked'
export type Recipient = Readonly<{deviceId:string,trust:DeviceTrust}>
export type Envelope = Readonly<{clientId:string,deviceId:string,ciphertext:Uint8Array}>
export interface PrivateMessenger {
  // The provider must bind recipient and conversation identity and check trust again when sealing.
  seal(conversationId:string,clientId:string,targets:readonly Recipient[],body:string):Promise<readonly Envelope[]>
  deliver(envelopes:readonly Envelope[]):Promise<void>
}
export function readiness(devices:readonly Recipient[],providerAvailable:boolean){
 if(!providerAvailable)return 'encryption-unavailable'
 if(!devices.length||devices.some(d=>!d.deviceId.trim()))return 'missing-device'
 if(new Set(devices.map(d=>d.deviceId)).size!==devices.length)return 'duplicate-device'
 if(devices.some(d=>d.trust!=='verified'))return 'verification-required'
 return 'ready'
}
