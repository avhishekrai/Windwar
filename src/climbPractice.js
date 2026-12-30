// A direct mission launch keeps all game saves in this tab's memory.
// Graphics and sound preferences remain those selected by the player.
export const climbPractice=new URLSearchParams(globalThis.location?.search||"").get("climb")==="1";
const memory=new Map();
const temporary={
 getItem:k=>memory.get(k)??null,
 setItem:(k,v)=>memory.set(k,String(v)),
 removeItem:k=>memory.delete(k),
 key:i=>Array.from(memory.keys())[i]??null,
 get length(){return memory.size}
};
export function progressStorage(){return climbPractice?temporary:globalThis.localStorage}
export function practiceURL(on){
 const url=new URL(location.href);
 url.hash="";
 if(on)url.searchParams.set("climb","1");
 else url.searchParams.delete("climb");
 return url.href;
}
