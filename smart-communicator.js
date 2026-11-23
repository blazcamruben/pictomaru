"use strict";
(function(){
const KEY="pictomaru-usage-v1",LIMIT=80;
const list=document.getElementById("smart-suggestions");
if(!list||!window.pictomaruSmart)return;
let usage={};try{const data=JSON.parse(localStorage.getItem(KEY)||"{}");if(data&&typeof data==="object"&&!Array.isArray(data))usage=data}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(usage))}catch{}}
function record(phrase){if(typeof phrase!=="string"||phrase.length>180)return;usage[phrase]=Math.min(999,Number(usage[phrase]||0)+1);const entries=Object.entries(usage).filter(([k,v])=>k.length<=180&&Number.isFinite(v)).sort((a,b)=>b[1]-a[1]).slice(0,LIMIT);usage=Object.fromEntries(entries);save();render()}
function render(){
list.replaceChildren();
const phrases=window.pictomaruSmart.getPhrases();
const ranked=phrases.filter(p=>usage[p.phrase]>0).sort((a,b)=>usage[b.phrase]-usage[a.phrase]).slice(0,6);
for(const p of ranked){const b=document.createElement("button");b.type="button";b.className="picto";b.setAttribute("aria-label","Frase frecuente: "+p.phrase);b.textContent=p.symbol+" "+p.label;b.onclick=()=>window.pictomaruSmart.choose(p.phrase);list.append(b)}
document.getElementById("smart-empty").hidden=ranked.length>0;
}
window.pictomaruSmart.record=record;
window.pictomaruSmart.refresh=render;
document.getElementById("smart-reset").onclick=()=>{if(!confirm("¿Borrar las sugerencias aprendidas de esta tablet?"))return;usage={};save();render()};
render();
})();