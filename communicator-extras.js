"use strict";
(function(){
const $=id=>document.getElementById(id);
const KEY="pictomaru-custom-phrases-v1",FAV="pictomaru-favorites-v1";
function read(key){try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[]}catch{return []}}
let custom=read(KEY),favorites=read(FAV);
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{alert("No se pudo guardar en este dispositivo.");return false}}
function announce(phrase){words.push(phrase);renderSentence();speak(phrase)}
function show(){
const area=$("custom-board");area.replaceChildren();
const list=custom.map((p,i)=>({symbol:p.symbol,label:p.label,phrase:p.phrase,index:i})).concat(favorites.filter(f=>!custom.some(c=>c.phrase===f)).map(f=>({symbol:"⭐",label:"Favorito",phrase:f,index:-1})));
for(const item of list){
const card=document.createElement("div");card.className="custom-card";
const button=document.createElement("button");button.className="picto";button.type="button";
const emoji=document.createElement("span");emoji.className="symbol";emoji.textContent=item.symbol;
const label=document.createElement("span");label.className="word";label.textContent=item.label;
button.append(emoji,label);button.setAttribute("aria-label",item.phrase);button.onclick=()=>announce(item.phrase);
const remove=document.createElement("button");remove.type="button";remove.textContent="Quitar";remove.setAttribute("aria-label","Quitar "+item.label);remove.onclick=()=>{if(item.index>=0){custom.splice(item.index,1);save(KEY,custom)}else{favorites=favorites.filter(f=>f!==item.phrase);save(FAV,favorites)}show()};
card.append(button,remove);area.append(card)
}
$("custom-empty").hidden=list.length>0;
}
$("favorite-current").onclick=()=>{const phrase=words.join(". ").trim();if(!phrase)return alert("Primero crea una frase con pictogramas.");if(!favorites.includes(phrase)){favorites.push(phrase);if(save(FAV,favorites))show()}};
$("add-custom").onsubmit=e=>{e.preventDefault();const label=$("custom-label").value.trim(),phrase=$("custom-phrase").value.trim(),symbol=$("custom-symbol").value.trim()||"💬";if(!label||!phrase)return;if(custom.length>=50)return alert("Máximo de 50 pictogramas personales.");custom.push({symbol:symbol.slice(0,12),label:label.slice(0,30),phrase:phrase.slice(0,180)});if(save(KEY,custom)){e.target.reset();show()}};
show();
})();