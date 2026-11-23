"use strict";
(function(){
  const KEY="pictomaru-content-release-v1";
  const config=window.PICTOMARU_UPDATE_CONFIG||{};
  const status=document.getElementById("update-status");
  const button=document.getElementById("check-updates");
  const MAX=120000;
  let current=null;
  function report(message){if(status)status.textContent=message}
  function validBoard(board){
    if(!board||typeof board!=="object"||Array.isArray(board))return false;
    const entries=Object.entries(board);
    if(entries.length<1||entries.length>20)return false;
    return entries.every(([name,items])=>typeof name==="string"&&name.length>0&&name.length<=40&&Array.isArray(items)&&items.length>0&&items.length<=40&&items.every(row=>Array.isArray(row)&&row.length===3&&row.every((v,i)=>typeof v==="string"&&v.length>0&&v.length<=(i===0?12:i===1?40:180))));
  }
  function validPack(pack){return pack&&pack.schema===1&&typeof pack.version==="string"&&/^\d{4}\.\d{2}\.\d{2}(?:\.\d{1,3})?$/.test(pack.version)&&validBoard(pack.board)}
  function apply(pack){if(!validPack(pack))return false;if(typeof window.pictomaruApplyBoard!=="function")return false;window.pictomaruApplyBoard(pack.board);current=pack;return true}
  try{const stored=localStorage.getItem(KEY);if(stored&&stored.length<=MAX){const pack=JSON.parse(stored);if(apply(pack))report("Contenido guardado disponible sin conexión · "+pack.version)}}catch{}
  async function check(){
    const url=config.manifestUrl;
    if(!url){report("Actualizaciones remotas pendientes de configurar. Se utiliza el contenido incluido.");return}
    let parsed;try{parsed=new URL(url);if(parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.search||parsed.hash)throw Error("URL no válida")}catch{report("Configuración de actualizaciones no válida.");return}
    if(!navigator.onLine){report("Sin conexión: se conserva la última versión disponible.");return}
    if(button)button.disabled=true;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),Math.min(Number(config.timeoutMs)||8000,15000));
    try{
      const response=await fetch(parsed.href,{cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal});
      if(!response.ok||response.type==="opaque"||Number(response.headers.get("content-length")||0)>MAX)throw Error("Respuesta no válida");
      const raw=await response.text();if(raw.length>MAX)throw Error("Paquete demasiado grande");
      const manifest=JSON.parse(raw);
      if(!manifest||manifest.schema!==1||typeof manifest.version!=="string"||!/^\d{4}\.\d{2}\.\d{2}(?:\.\d{1,3})?$/.test(manifest.version)||typeof manifest.sha256!=="string"||!/^[a-f0-9]{64}$/i.test(manifest.sha256)||typeof manifest.packUrl!=="string")throw Error("Manifiesto inválido");
      const packUrl=new URL(manifest.packUrl,parsed.href);
      if(packUrl.origin!==parsed.origin||packUrl.protocol!=="https:"||packUrl.username||packUrl.password||packUrl.hash)throw Error("Origen no permitido");
      if(current&&manifest.version<=current.version){report("Contenido actualizado · "+current.version);return}
      const responsePack=await fetch(packUrl.href,{cache:"no-store",credentials:"omit",redirect:"error",signal:controller.signal});
      if(!responsePack.ok||Number(responsePack.headers.get("content-length")||0)>MAX)throw Error("Descarga no válida");
      const bytes=new Uint8Array(await responsePack.arrayBuffer());
      if(bytes.length>MAX)throw Error("Paquete demasiado grande");
      if(!crypto.subtle)throw Error("Verificación criptográfica no disponible");
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(v=>v.toString(16).padStart(2,"0")).join("");
      if(hash.toLowerCase()!==manifest.sha256.toLowerCase())throw Error("Integridad incorrecta");
      const pack=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
      if(!validPack(pack)||pack.version!==manifest.version)throw Error("Contenido inválido");
      // Guardar antes de activar: si falla el almacenamiento, conservar versión anterior.
      localStorage.setItem(KEY,JSON.stringify(pack));
      if(!apply(pack))throw Error("No se pudo activar");
      report("Contenido nuevo cargado · "+pack.version);
    }catch(e){report("No se pudo actualizar. Se conserva el contenido disponible sin conexión.")}
    finally{clearTimeout(timer);if(button)button.disabled=false}
  }
  if(button)button.addEventListener("click",check);
  window.addEventListener("load",check,{once:true});
})();
