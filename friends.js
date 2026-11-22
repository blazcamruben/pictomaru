"use strict";
// Prototipo local. No implementa chat ni una lista real de contactos autorizados.
const PHRASES={
greetings:[["👋","Hola","¡Hola! ¿Cómo estás?"],["😊","Estoy bien","¡Estoy muy bien!"],["❤️","Te quiero","Te quiero mucho"],["🙏","Gracias","Muchas gracias"]],
needs:[["🙋","Ayuda","¿Puedes ayudarme?"],["📞","Hablar","¿Podemos hablar?"],["😢","Triste","Hoy me siento triste"],["🛑","Parar","Ahora necesito descansar"]],
plans:[["🎮","Jugar","¿Quieres jugar conmigo?"],["🚶","Pasear","¿Vamos a pasear?"],["🎵","Música","¿Escuchamos música?"],["📅","Quedar","¿Cuándo podemos vernos?"]]
};
const $=id=>document.getElementById(id);let current="greetings";
function say(t){if(!("speechSynthesis" in window)){status("La voz no está disponible en este dispositivo.");return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="es-ES";u.rate=.9;speechSynthesis.speak(u)}
function status(t){$("friend-notice").textContent=t}
function render(){const b=$("friend-options");b.replaceChildren();for(const [emoji,label,phrase] of PHRASES[current]){const button=document.createElement("button");button.className="picto";const icon=document.createElement("span");icon.className="symbol";icon.textContent=emoji;icon.setAttribute("aria-hidden","true");const text=document.createElement("span");text.className="word";text.textContent=label;button.append(icon,text);button.onclick=()=>{$("friend-message").value=phrase;say(phrase)};b.append(button)}for(const key of Object.keys(PHRASES))$(key).setAttribute("aria-pressed",String(key===current))}
for(const key of Object.keys(PHRASES))$(key).onclick=()=>{current=key;render()};
$("friend-speak").onclick=()=>say($("friend-message").value);
$("friend-copy").onclick=async()=>{const message=$("friend-message").value;if(!message)return status("Primero prepara un mensaje.");try{await navigator.clipboard.writeText(message);status("Mensaje copiado. Pégalo en una conversación con una persona de confianza.")}catch{status("No se pudo copiar automáticamente. Selecciona el texto para copiarlo.")}};
$("friend-share").onclick=async()=>{const message=$("friend-message").value;if(!message)return status("Primero prepara un mensaje.");if(!navigator.share)return status("Compartir no está disponible. Usa Copiar.");try{await navigator.share({text:message})}catch(e){if(e.name!=="AbortError")status("No se pudo compartir el mensaje.")}};
$("friend-message").value="¡Hola! ¿Cómo estás?";render();