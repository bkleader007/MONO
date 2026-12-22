import './globals.css'
import './auth.css'
import './finish.css'
import DeviceRuntime from './DeviceRuntime'
export const metadata={title:'MONO',icons:{icon:'/mono-192.png',apple:'/mono-180.png'},appleWebApp:{capable:true,title:'MONO'}}
export const viewport = {themeColor:'#09090b',width:'device-width', initialScale:1, interactiveWidget:'resizes-content' as const}
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body><DeviceRuntime/>{children}</body></html>
}

