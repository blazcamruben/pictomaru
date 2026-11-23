"use strict";
// Pictogramas iniciales con emoji como marcadores provisionales.
// Sustituir por pictogramas con licencia y atribución antes de publicar.
let DATA={
 "Necesidades":[["🍽️","Comer","Quiero comer"],["💧","Agua","Quiero beber agua"],["🚽","Baño","Necesito ir al baño"],["🆘","Ayuda","Necesito ayuda"],["🏠","Casa","Quiero ir a casa"],["😴","Descansar","Necesito descansar"]],
 "Emociones":[["😊","Contento","Estoy contento"],["😢","Triste","Estoy triste"],["😠","Enfadado","Estoy enfadado"],["😨","Miedo","Tengo miedo"],["🤕","Dolor","Me duele"],["❤️","Cariño","Quiero un abrazo"]],
 "Personas":[["👩","Mamá","Quiero ver a mamá"],["👨","Papá","Quiero ver a papá"],["👩‍🏫","Profesional","Quiero hablar con mi profesional"],["👥","Amigos","Quiero estar con mis amigos"]],
 "Actividades":[["🚶","Pasear","Quiero pasear"],["🎵","Música","Quiero escuchar música"],["📖","Leer","Quiero leer"],["🎮","Jugar","Quiero jugar"],["🧼","Lavar manos","Voy a lavarme las manos"],["🪥","Dientes","Voy a lavarme los dientes"]],
 "Respuestas":[["👍","Sí","Sí"],["👎","No","No"],["🙏","Por favor","Por favor"],["👋","Hola","Hola"],["🛑","Parar","Quiero parar"],["🔁","Otra vez","Otra vez"]]
};
const $=id=>document.getElementById(id);
const ACTIVE_PROFILE=localStorage.getItem("pictomaru-profile-active-v1")||"default";
const KEY=ACTIVE_PROFILE==="default"?"pictomaru-settings-v1":"pictomaru-settings-profile-"+ACTIVE_PROFILE;
let settings={columns:3,rate:1,profile:""};
try{const saved=JSON.parse(localStorage.getItem(KEY)||"{}");settings={...settings,...saved}}catch{}
let category=Object.keys(DATA)[0],words=[];
function speak(text){if(!("speechSynthesis" in window)){alert("Este dispositivo no tiene síntesis de voz disponible.");return}speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang="es-ES";utterance.rate=Number(settings.rate);const voices=speechSynthesis.getVoices();utterance.voice=voices.find(v=>v.lang.toLowerCase().startsWith("es"))||null;speechSynthesis.speak(utterance)}
function renderSentence(){$("sentence").textContent=words.length?words.join(". "):"Toca una imagen para comunicarte"}
function render(){document.documentElement.style.setProperty("--cols",settings.columns);$("categories").replaceChildren();Object.keys(DATA).forEach(name=>{const b=document.createElement("button");b.textContent=name;b.setAttribute("aria-pressed",String(name===category));b.onclick=()=>{category=name;render()};$("categories").append(b)});$("board").replaceChildren();DATA[category].forEach(([symbol,label,phrase])=>{const b=document.createElement("button");b.className="picto";b.setAttribute("aria-label",label+": "+phrase);const s=document.createElement("span");s.className="symbol";s.textContent=symbol;s.setAttribute("aria-hidden","true");const w=document.createElement("span");w.className="word";w.textContent=label;b.append(s,w);b.onclick=()=>{words.push(phrase);renderSentence();speak(phrase);window.pictomaruSmart?.record?.(phrase)};$("board").append(b)});renderSentence();window.pictomaruSmart?.refresh?.()}
$("speak").onclick=()=>speak(words.join(". ")||"Selecciona un pictograma");
$("undo").onclick=()=>{words.pop();renderSentence()};
$("clear").onclick=()=>{words=[];if("speechSynthesis" in window)speechSynthesis.cancel();renderSentence()};
$("settings").onclick=()=>{$("profile").value=settings.profile;$("columns").value=String(settings.columns);$("rate").value=String(settings.rate);$("preferences").showModal()};
$("save").onclick=()=>{settings={profile:$("profile").value.trim(),columns:Number($("columns").value),rate:Number($("rate").value)};localStorage.setItem(KEY,JSON.stringify(settings));render()};
render();
window.pictomaruSmart={
 getPhrases:()=>Object.values(DATA).flat().map(([symbol,label,phrase])=>({symbol,label,phrase})),
 choose:phrase=>{words.push(phrase);renderSentence();speak(phrase);window.pictomaruSmart.record?.(phrase)}
};
window.pictomaruApplyBoard=function(board){
  DATA=structuredClone(board);
  category=Object.keys(DATA)[0];
  words=[];
  render();
  window.pictomaruSmart?.refresh?.();
};
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));