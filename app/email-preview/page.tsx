import {emails,render} from '../../supabase/mail.mjs'
export default function Preview(){
 return <div style={{height:'100dvh',overflow:'auto',background:'#09090b'}}>
 {emails.map(mail=><div key={mail[0]} style={{maxWidth:620,margin:'24px auto'}}>
  <h2 style={{padding:12,fontSize:17}}>{mail[1]}</h2>
  <iframe title={mail[1]} sandbox="" style={{width:'100%',height:660,border:0}} srcDoc={render(mail,true)}/>
 </div>)}</div>
}
