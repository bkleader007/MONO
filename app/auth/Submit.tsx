'use client'
import {useFormStatus} from 'react-dom'
import {ArrowRight} from 'lucide-react'
export default function Submit({title}:{title:string}){
 const {pending}=useFormStatus()
 return <button className="action" disabled={pending}>{pending?'Please wait…':title}<ArrowRight/></button>
}
