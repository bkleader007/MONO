import type {MetadataRoute} from 'next'
export default function manifest():MetadataRoute.Manifest{
 return {id:'/',name:'MONO',short_name:'MONO',description:'Focused conversations and 24-hour notes.',
  start_url:'/chats',scope:'/',display:'standalone',background_color:'#09090b',theme_color:'#09090b',
  icons:[{src:'/mono-192.png',sizes:'192x192',type:'image/png'},{src:'/mono-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/mono-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]}
}
