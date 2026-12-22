export const emails = [
 ['confirmation','Confirm your MONO account','ACCOUNT SETUP','Welcome to','MONO.','Confirm your email address to choose your handle and start connecting. Open the link in the browser where you signed up.','Confirm email','If you didn’t create a MONO account, you can ignore this email.'],
 ['magic_link','Your MONO sign-in link','SIGN IN','Welcome','back.','Use this one-time link to sign in. Open it in the same browser where you requested it.','Sign in to MONO','Anyone with this link may be able to sign in. Never forward it. If you didn’t request it, ignore this email.'],
 ['recovery','Reset your MONO password','ACCOUNT RECOVERY','Choose a new','password.','Use this link to change your account password. Your private chat passphrase will stay the same.','Reset password','If you didn’t request a reset, ignore this email. Your password won’t change.'],
 ['email_change','Confirm your MONO email change','EMAIL CHANGE','Confirm your','email change.','You requested a new email address for your MONO account. You may need to confirm the change from both inboxes.','Confirm change','If this wasn’t you, don’t confirm. Open MONO directly and review your active sessions.']
]
export function render(mail,preview=false){
 const [id,subject,section,title,em,body,cta,notice]=mail
 const href=preview?'#preview':id==='recovery'?'{{ .SiteURL }}/recover#token_hash={{ .TokenHash }}':'{{ .ConfirmationURL }}'
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${subject}</title>
<style>@media(max-width:520px){.pad{padding:24px!important}.hero{font-size:38px!important;line-height:42px!important}.wrap{padding:16px 8px!important}}</style></head>
<body style="margin:0;background:#09090b;color:#fafafa;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${body}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#09090b"><tr><td class="wrap" align="center" style="padding:40px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#121215" style="max-width:536px;border:1px solid #303034;border-radius:3px;text-align:left">
<tr><td class="pad" style="padding:24px 36px;border-bottom:1px solid #303034">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
<td style="font:bold 26px Arial;color:#fafafa;letter-spacing:-1.6px">MONO<span style="color:#f59e0b">.</span></td>
<td align="right" style="font:11px 'Courier New',monospace;letter-spacing:1px;color:#b4b4bd">${section}</td>
</tr></table></td></tr>
<tr><td class="pad" style="padding:40px 36px">
<h1 class="hero" style="margin:0;color:#fafafa;font:bold 46px/49px Arial;letter-spacing:-2px">${title}<br><em style="font-family:Georgia,serif;font-weight:normal;letter-spacing:-1px">${em}</em></h1>
<p style="margin:20px 0 28px;font:16px/25px Arial;color:#d1d1d6">${body}</p>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td bgcolor="#f59e0b" align="center" style="border-radius:3px;mso-padding-alt:16px">
<a href="${href}" style="display:block;padding:16px;color:#09090b;text-decoration:none;font:bold 16px/20px Arial">${cta} &nbsp; &#8599;</a></td></tr></table>
<p style="margin:24px 0 0;color:#aaaab4;font:14px/21px Arial">${notice}</p></td></tr>
<tr><td class="pad" style="border-top:1px solid #303034;padding:20px 36px;color:#a1a1aa;font:italic 16px Georgia,serif">Less noise. More connection.</td></tr></table>
</td></tr></table></body></html>`
}

