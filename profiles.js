"use strict";
(function(){
 const INDEX="pictomaru-profile-index-v1",ACTIVE="pictomaru-profile-active-v1",SETTINGS="pictomaru-settings-v1";
 const $=id=>document.getElementById(id);
 function read(k,fallback){try{const x=JSON.parse(localStorage.getItem(k));return x??fallback}catch{return fallback}}
 function list(){const x=read(INDEX,[]);return Array.isArray(x)?x.filter(p=>p&&typeof p.id==="string"&&typeof p.name==="string").slice(0,12):[]}
 function active(){return localStorage.getItem(ACTIVE)||"default"}
 function settingsKey(id){return id==="default"?SETTINGS:"pictomaru-settings-profile-"+id}
 function saveProfiles(profiles){localStorage.setItem(INDEX,JSON.stringify(profiles))}
 function status(t){$("profile-status").textContent=t}
 function render(){
  const profiles=[{id:"default",name:"Principal"},...list()],chosen=active();
  const area=$("profile-list");area.replaceChildren();
  for(const p of profiles){
   const line=document.createElement("p");const button=document.createElement("button");
   button.type="button";button.textContent=(p.id===chosen?"✓ ":"")+"Usar "+p.name;
   button.setAttribute("aria-pressed",String(p.id===chosen));
   button.onclick=()=>{localStorage.setItem(ACTIVE,p.id);render();status("Perfil activo: "+p.name)};
   line.append(button);
   if(p.id!=="default"){
    const remove=document.createElement("button");remove.type="button";remove.textContent="Eliminar "+p.name;
    remove.onclick=()=>{if(!confirm("¿Eliminar el perfil "+p.name+"? Sus datos locales se conservarán hasta una limpieza explícita. Exporta una copia antes."))return;saveProfiles(list().filter(x=>x.id!==p.id));localStorage.removeItem(settingsKey(p.id));if(active()===p.id)localStorage.setItem(ACTIVE,"default");render()};
    line.append(" ",remove);
   }area.append(line);
  }
  const s=read(settingsKey(chosen),{});
  $("profile-columns").value=[2,3,4].includes(Number(s.columns))?String(s.columns):"3";
  $("profile-rate").value=[0.8,1,1.15].includes(Number(s.rate))?String(s.rate):"1";
 }
 $("profile-form").onsubmit=e=>{
  e.preventDefault();const name=$("profile-name").value.trim();if(!name)return;
  const profiles=list();if(profiles.length>=12)return status("Máximo de 12 perfiles.");
  const id=crypto.randomUUID?crypto.randomUUID():String(Date.now())+"-"+Math.random().toString(36).slice(2);
  try{profiles.push({id,name:name.slice(0,40)});saveProfiles(profiles);localStorage.setItem(ACTIVE,id);e.target.reset();render();status("Perfil creado. Configura sus opciones.")}catch{status("No se pudo guardar el perfil.")}
 };
 $("profile-options").onsubmit=e=>{
  e.preventDefault();const id=active(),s=read(settingsKey(id),{});
  const columns=Number($("profile-columns").value),rate=Number($("profile-rate").value);
  if(![2,3,4].includes(columns)||![0.8,1,1.15].includes(rate))return;
  try{localStorage.setItem(settingsKey(id),JSON.stringify({...s,columns,rate}));status("Opciones guardadas. Abre el comunicador para aplicarlas.")}catch{status("No se pudieron guardar las opciones.")}
 };
 render();
})();