"use strict";
(function(){
const KEY="pictomaru-accessibility-v1";
const $=id=>document.getElementById(id);
const form=$("advanced-accessibility");if(!form)return;
let data={};try{data=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch{}
$("access-size").checked=data.size==="large";
$("access-contrast").checked=data.contrast===true;
$("access-calm").checked=data.calm===true;
$("access-hold").value=String([0,500,1000,1500].includes(Number(data.holdMs))?data.holdMs:0);
$("access-scan").checked=data.scan===true;
function apply(){document.body.classList.toggle("large-mode",data.size==="large");document.body.classList.toggle("contrast-mode",data.contrast===true);document.body.classList.toggle("calm-mode",data.calm===true)}
form.onsubmit=e=>{e.preventDefault();data={...data,size:$("access-size").checked?"large":"normal",contrast:$("access-contrast").checked,calm:$("access-calm").checked,holdMs:Number($("access-hold").value),scan:$("access-scan").checked};try{localStorage.setItem(KEY,JSON.stringify(data));apply();$("access-status").textContent="Preferencias guardadas. La pulsación prolongada y el barrido se aplicarán en el comunicador."}catch{$("access-status").textContent="No se pudieron guardar las preferencias."}};
})();
