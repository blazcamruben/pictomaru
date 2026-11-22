"use strict";
const GAMES={
"Dinero":[{q:"Quieres comprar una manzana que cuesta 1 €. ¿Qué moneda utilizas?",options:[["🪙","1 euro"],["💶","5 euros"],["💳","Tarjeta"]],correct:0,why:"Una moneda de 1 euro sirve para pagar exactamente 1 euro."},{q:"El pan cuesta 2 €. ¿Qué cantidad necesitas?",options:[["🪙","1 euro"],["💶","2 euros"],["💶","10 euros"]],correct:1,why:"Para pagar 2 euros necesitas 2 euros."}],
"Trabajo":[{q:"Antes de limpiar una mesa, ¿qué haces?",options:[["🧤","Preparar el material adecuado"],["🏃","Salir corriendo"],["🎮","Jugar"]],correct:0,why:"Primero preparamos el material y seguimos las instrucciones de seguridad."},{q:"Si no sabes hacer una tarea, ¿qué puedes hacer?",options:[["🙋","Pedir ayuda"],["❌","Ocultarlo"],["😠","Enfadarte"]],correct:0,why:"Pedir ayuda es una buena decisión."}],
"Vida diaria":[{q:"¿Qué hacemos antes de comer?",options:[["🧼","Lavarnos las manos"],["👟","Ponernos zapatos"],["📺","Encender la tele"]],correct:0,why:"Lavarnos las manos ayuda a mantener la higiene."},{q:"Si necesitas cruzar una calle, ¿qué haces?",options:[["🚦","Buscar un paso seguro y mirar"],["🏃","Cruzar sin mirar"],["📱","Mirar el móvil"]],correct:0,why:"Hay que cruzar por un lugar seguro, atendiendo al tráfico y a los semáforos."}],
"Emociones":[{q:"¿Qué imagen representa alegría?",options:[["😢","Tristeza"],["😊","Alegría"],["😠","Enfado"]],correct:1,why:"La cara sonriente puede representar alegría."},{q:"Si te sientes mal, ¿qué puedes hacer?",options:[["🗣️","Explicarlo o pedir apoyo"],["🤐","No decirlo nunca"],["🚫","Dejar de comunicarte"]],correct:0,why:"Expresar cómo te sientes puede ayudarte a recibir apoyo."}]
};
// Nuevas actividades originales, sin dependencias externas.
GAMES["Dinero"].push(
{q:"Tienes 5 euros y compras algo de 3 euros. ¿Cuánto te devuelven?",options:[["🪙","2 euros"],["💶","5 euros"],["🪙","1 euro"]],correct:0,why:"Cinco menos tres son dos euros."},
{q:"¿Qué hacemos antes de pagar en una tienda?",options:[["🏷️","Mirar el precio"],["🏃","Salir sin pagar"],["🎮","Jugar"]],correct:0,why:"Mirar el precio ayuda a saber cuánto cuesta."});
GAMES["Trabajo"].push(
{q:"El suelo está mojado. ¿Qué debes hacer?",options:[["⚠️","Señalizar y avisar"],["🏃","Correr"],["🙈","Ignorarlo"]],correct:0,why:"Señalizar ayuda a prevenir resbalones."},
{q:"Terminas tu tarea. ¿Qué haces?",options:[["🙋","Avisar a la persona responsable"],["🧹","Dejar el material tirado"],["❌","Irme sin avisar"]],correct:0,why:"Avisar permite organizar el siguiente paso."});
GAMES["Vida diaria"].push(
{q:"¿Qué haces si no encuentras el camino a casa?",options:[["🙋","Pedir ayuda a una persona de confianza"],["🏃","Correr sin rumbo"],["🙈","Esconderte"]],correct:0,why:"Pedir ayuda a una persona de confianza es una opción segura."},
{q:"¿Qué utilizamos para cepillarnos los dientes?",options:[["🪥","Cepillo de dientes"],["🥄","Cuchara"],["🔑","Llave"]],correct:0,why:"Usamos un cepillo de dientes."});
GAMES["Emociones"].push(
{q:"¿Qué puedes hacer si estás enfadado?",options:[["🌬️","Respirar y pedir una pausa"],["👊","Golpear"],["📣","Gritar a otra persona"]],correct:0,why:"Una pausa puede ayudar a regular las emociones."},
{q:"Tu compañero está triste. ¿Qué puedes hacer?",options:[["❤️","Preguntar si necesita apoyo"],["😂","Reírte"],["🚫","No escuchar"]],correct:0,why:"Preguntar con respeto demuestra empatía."});
GAMES["Comunicación"]=[
{q:"Necesitas agua. ¿Qué puedes decir?",options:[["💧","Quiero agua"],["🚗","Quiero un coche"],["🎵","Quiero música"]],correct:0,why:"Puedes pedir agua con palabras o pictogramas."},
{q:"No quieres continuar una actividad. ¿Qué puedes comunicar?",options:[["🛑","Quiero parar"],["🍽️","Quiero comer"],["🎉","Felicidades"]],correct:0,why:"Decir que quieres parar es una forma válida de comunicarte."},
{q:"No has entendido una explicación. ¿Qué puedes pedir?",options:[["🔁","Repítelo, por favor"],["🏠","Quiero ir a casa"],["🎮","Quiero jugar"]],correct:0,why:"Pedir que repitan algo puede ayudarte."}];
const $=id=>document.getElementById(id);let game="Dinero",index=0,answered=false,level=1;
const LEVEL_KEY="pictomaru-games-level";
try{const n=Number(localStorage.getItem(LEVEL_KEY));if([1,2,3].includes(n))level=n}catch{}
function currentQuestions(){return GAMES[game].slice(0,level===1?2:level===2?3:4)}
function say(t){if(!("speechSynthesis" in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="es-ES";u.rate=.9;window.speechSynthesis.speak(u)}
function render(){answered=false;$("game-title").textContent=game;$("game-menu").replaceChildren();Object.keys(GAMES).forEach(name=>{const b=document.createElement("button");b.textContent=name;b.setAttribute("aria-pressed",String(name===game));b.onclick=()=>{game=name;index=0;render()};$("game-menu").append(b)});const q=currentQuestions()[index];$("instruction").textContent=q.q;$("feedback").textContent="";$("next").hidden=true;$("game-board").replaceChildren();q.options.forEach(([symbol,label],i)=>{const b=document.createElement("button");b.className="picto";const emoji=document.createElement("span");emoji.className="symbol";emoji.textContent=symbol;emoji.setAttribute("aria-hidden","true");const word=document.createElement("span");word.className="word";word.textContent=label;b.append(emoji,word);b.onclick=()=>{if(answered)return;answered=true;const right=i===q.correct;const message=(right?"¡Muy bien! ":"Vamos a practicar. ")+q.why;$("feedback").textContent=message;say(message);$("next").hidden=false;Array.from($("game-board").children).forEach(btn=>btn.disabled=true)};$("game-board").append(b)})}
const levelSelect=document.createElement("select");levelSelect.setAttribute("aria-label","Nivel de dificultad");levelSelect.innerHTML='<option value="1">Nivel 1 · Inicial</option><option value="2">Nivel 2 · Medio</option><option value="3">Nivel 3 · Avanzado</option>';levelSelect.value=String(level);levelSelect.onchange=()=>{level=Number(levelSelect.value);localStorage.setItem(LEVEL_KEY,String(level));index=0;render()};$("game-menu").before(levelSelect);
$("hear").onclick=()=>say(currentQuestions()[index].q);$("restart").onclick=()=>{index=0;render()};$("next").onclick=()=>{index=(index+1)%currentQuestions().length;render()};render();