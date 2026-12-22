export const day = 86400000
export type Note = {author:number, text:string, time:number}
export function active(notes:Note[],now:number){
  return notes.filter(note=>note.time+day>now)
}
export function canPost(notes:Note[],text:string,now:number){
  return !!text.trim() && Array.from(text).length<=280 &&
    notes.filter(n=>n.author===0 && n.time>now-3600000).length<5
}
