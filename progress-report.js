"use strict";
(()=>{
const KEY="pictomaru-goals-v1", $=id=>document.getElementById(id);
const status=$("status"), now=()=>new Date().toISOString();
const safeText=x=>typeof x==="string"?x:"";
let goals=[];
try{const data=JSON.parse(localStorage.getItem(KEY)||"[]");if(Array.isArray(data))goals=data.filter(g=>g&&typeof g.id==="string"&&typeof g.title==="string"&&Array.isArray(g.logs)).slice(0,60).map(g=>({...g,logs:g.logs.slice(-100)}))}catch{status.textContent="No se pudieron leer los registros guardados."}
function save(){try{localStorage.setItem(KEY,JSON.stringify(goals));return true}catch{status.textContent="Sin espacio o almacenamiento no disponible. No se guardaron los cambios.";return false}}
function change(mutator){const before=JSON.stringify(goals);mutator();if(!save())goals=JSON.parse(before);render()}
const active=window.PICTOMARU_PROFILE_STORAGE?.active?.()||"default";
$("profile-name").textContent="Perfil activo: "+active;
function el(tag,text){const node=document.createElement(tag);node.textContent=text;return node}
function reportText(){const lines=["PICTOMARU · Resumen de objetivos","Perfil: "+active,"Fecha: "+new Date().toLocaleString("es-ES"),""];for(const g of goals){lines.push("OBJETIVO: "+g.title,"Notas: "+safeText(g.notes));for(const log of g.logs){lines.push("  "+new Date(log.at).toLocaleString("es-ES")+" · "+log.result)}}return lines.join("\n")}
function render(){const root=$("goals");root.replaceChildren();if(!goals.length)root.append(el("p","Todavía no hay objetivos."));for(const g of goals){const card=el("section","");card.className="speech";card.append(el("h3",g.title));if(g.notes)card.append(el("p",g.notes));const count=g.logs.filter(x=>x.result==="Conseguido").length;card.append(el("p",g.logs.length+" registros · "+count+" conseguidos"));for(const value of ["Conseguido","Con apoyo","En proceso"]){const b=el("button",value);b.type="button";b.onclick=()=>change(()=>{const target=goals.find(x=>x.id===g.id);if(target)target.logs.push({at:now(),result:value});if(target&&target.logs.length>100)target.logs.shift()});card.append(b)}const del=el("button","Eliminar objetivo");del.type="button";del.onclick=()=>{if(confirm("¿Eliminar el objetivo y todos sus registros?"))change(()=>{goals=goals.filter(x=>x.id!==g.id)})};card.append(del);root.append(card)}$("report").textContent=reportText()}
$("goal-form").addEventListener("submit",e=>{e.preventDefault();const title=$("goal-title").value.trim().slice(0,100),notes=$("goal-notes").value.trim().slice(0,400);if(!title)return;if(goals.length>=60){status.textContent="Máximo de 60 objetivos.";return}const before=goals.length;change(()=>goals.push({id:(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random()),title,notes,logs:[]}));if(goals.length>before){e.target.reset();status.textContent="Objetivo guardado en este perfil."}});
$("export-report").onclick=()=>{const blob=new Blob([reportText()],{type:"text/plain;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="pictomaru-seguimiento.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$("print-report").onclick=()=>window.print();
render();
})();