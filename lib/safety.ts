// Device-only demo rules. Never send text or classifier hits to telemetry.
export type Surface = 'chat' | 'note' | 'request'
const abuse = new Set(['মাদারচোদ','বোকাচোদা','বালছাল','খানকির','চুতিয়া','madarchod','bocachoda','bokachoda','motherfucker','fuck','asshole','bitch'])
const link = /(?:https?:\/\/|www\.|(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,}|(?:\d{1,3}\.){3}\d{1,3})/u
const secret = /(?:\b(?:otp|pin|password|passcode|verification code|recovery phrase|seed phrase)\b|ওটিপি|পিন কোড|পাসওয়ার্ড|পাসওয়ার্ড)/u
const request = /(?:\b(?:send|share|give|tell|enter|forward|dao|den|din|pathao|bolo)\b|দাও|দিন|পাঠা|বলো|বলুন|শেয়ার|শেয়ার)/u
const digits = /(?:\p{Nd}[\s-]?){4,8}/u
const explicitScheme = /(?:javascript|data|file|vbscript):/u

export function checkText(raw:string,surface:Surface){
  const text=raw.normalize('NFKC').toLowerCase().replace(/[\u200b-\u200f\u2060\ufeff]/gu,'')
  const words=text.match(/[\p{L}\p{M}\p{N}]+/gu)??[]
  if(!text.trim())return {level:'block',reason:'Write some text first.'} as const
  if(words.some(word=>abuse.has(word.normalize('NFC'))))
    return {level:'block',reason:'Please remove abusive language before sending.'} as const
  if(explicitScheme.test(text)||/[\u202a-\u202e\u2066-\u2069]/u.test(text))
    return {level:'block',reason:'Remove unsafe links or hidden direction controls.'} as const
  if(surface==='request'&&link.test(text))
    return {level:'block',reason:'Links are disabled in message requests.'} as const
  if(secret.test(text)&&(request.test(text)||digits.test(text)))
    return {level:'warn',reason:'Never share passwords, PINs or verification codes. Check this message.'} as const
  if(link.test(text))
    return {level:'warn',reason:'Unverified link. Check the destination before sharing. Links stay plain text.'} as const
  return {level:'pass',reason:''} as const
}
