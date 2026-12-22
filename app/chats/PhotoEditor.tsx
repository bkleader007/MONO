'use client'
import {useState} from 'react'
import {Portrait} from './Activity'
export default function PhotoEditor({current}:{current:string|null}){
 const [photo,set]=useState(current)
 const [error,warn]=useState('')
 const [busy,work]=useState(false)
 async function load(file:File){
  work(true);warn('')
  try{
   if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>5*1024*1024)throw Error()
   const img=await createImageBitmap(file)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=192
   const ctx=canvas.getContext('2d')!
   const size=Math.min(img.width,img.height)
   ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,192,192)
   img.close()
   const pixels=ctx.getImageData(0,0,192,192)
   const d=pixels.data
   for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=.299*d[i]+.587*d[i+1]+.114*d[i+2]
   ctx.putImageData(pixels,0,0)
   const jpeg=canvas.toDataURL('image/jpeg',.78).split(',')[1]
   if(!jpeg||jpeg.length>40000)throw Error()
   set(jpeg)
  }catch{warn('Choose a JPEG, PNG or WebP up to 5 MB.')}
  finally{work(false)}
 }
 return <div className="photoEditor">
  <Portrait large name="+" photo={photo}/>
  <input type="hidden" name="portrait" value={photo??''}/>
  <label>{busy?'Processing…':'Choose photo'}<input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
   const f=e.target.files?.[0];e.target.value='';if(f)void load(f)
  }}/></label>
  {photo&&<button type="button" disabled={busy} onClick={()=>set(null)}>Remove</button>}
  {error&&<p role="alert">{error}</p>}
 </div>
}
