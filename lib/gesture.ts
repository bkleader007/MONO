export function gesture(dx:number,dy:number){
  if(Math.abs(dx)<68 || Math.abs(dx)<Math.abs(dy)*2) return null
  return dx<0?'notes':'reply'
}
