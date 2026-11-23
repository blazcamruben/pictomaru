"use strict";
(function(){
const $=id=>document.getElementById(id),status=t=>$("status").textContent=t;
const prefix="pictomaru-",MAX=12_000_000;
function keys(){return Object.keys(localStorage).filter(k=>k.startsWith(prefix)&&!k.includes("token")&&!k.includes("secret")).sort()}
$("export").onclick=()=>{
 const entries={};for(const k of keys())entries[k]=localStorage.getItem(k);
 const payload={format:"pictomaru-backup",version:2,createdAt:new Date().toISOString(),entries};
 const data=JSON.stringify(payload);if(data.length>MAX)return status("La copia supera el límite de 12 MB. Reduce fotografías.");
 const url=URL.createObjectURL(new Blob([data],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download="pictomaru-copia-completa-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 status("Copia exportada. Contiene datos personales sin cifrar: guárdala de forma privada.");
};
$("import").onclick=async()=>{
 const file=$("backup-file").files[0];if(!file)return status("Selecciona una copia JSON.");
 if(file.size>MAX)return status("Archivo demasiado grande (máximo 12 MB).");
 let payload;try{payload=JSON.parse(await file.text())}catch{return status("JSON no válido.")}
 if(payload?.format!=="pictomaru-backup"||![1,2].includes(payload.version)||!payload.entries||typeof payload.entries!=="object"||Array.isArray(payload.entries))return status("Formato no compatible.");
 const entries=Object.entries(payload.entries);
 if(entries.length>250||entries.some(([k,v])=>typeof k!=="string"||!k.startsWith(prefix)||k.length>180||typeof v!=="string"||v.length>MAX||/token|secret/i.test(k)))return status("La copia contiene claves no permitidas.");
 // v1: validar JSON para claves antiguas y no importar valores inesperados.
 if(entries.some(([k,v])=>{if(k==="pictomaru-games-level")return !["1","2","3"].includes(v);try{JSON.parse(v);return false}catch{return true}}))return status("La copia contiene valores inválidos.");
 if(!confirm("Se importarán "+entries.length+" claves. Los datos existentes con el mismo nombre se sustituirán. ¿Continuar?"))return;
 const before={};try{for(const [k]of entries)before[k]=localStorage.getItem(k);for(const [k,v]of entries)localStorage.setItem(k,v);status("Copia importada. Reinicia las pantallas para actualizar los datos.")}catch{for(const [k,v]of Object.entries(before)){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}status("Error al importar. Se intentó restaurar el estado anterior.")}
};
})();