"use strict";
(function(){
 let prefs={};try{prefs=JSON.parse(localStorage.getItem("pictomaru-accessibility-v1")||"{}")||{}}catch{}
 const hold=[500,1000,1500].includes(Number(prefs.holdMs))?Number(prefs.holdMs):0;
 // Pulsación prolongada solo para los pictogramas del tablero principal.
 // No intercepta teclado ni TalkBack: estos mantienen la activación nativa.
 if(hold){
  const board=document.getElementById("board");
  let timer=null,armed=null,done=false;
  const cancel=()=>{clearTimeout(timer);timer=null;armed=null};
  board?.addEventListener("pointerdown",e=>{
   const b=e.target.closest("button.picto");if(!b||e.pointerType==="mouse")return;
   cancel();armed=b;done=false;
   timer=setTimeout(()=>{if(armed===b){done=true;b.click()}cancel()},hold);
  });
  for(const type of ["pointerup","pointercancel","pointerleave"])board?.addEventListener(type,cancel);
  board?.addEventListener("click",e=>{
   if(e.detail===0)return; // teclado, accesibilidad y activación programática
   if(e.target.closest("button.picto")&&!done){e.preventDefault();e.stopImmediatePropagation()}
   done=false;
  },true);
 }
 if(!prefs.scan)return;
 const board=document.getElementById("board");let index=-1;
 const clear=()=>{board?.querySelectorAll(".scan-highlight").forEach(el=>el.classList.remove("scan-highlight"))};
 document.addEventListener("keydown",e=>{
  if(e.target.closest("input,select,textarea,dialog")||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key!==" "&&e.key!=="Enter")return;
  const buttons=[...board?.querySelectorAll("button.picto")||[]];if(!buttons.length)return;
  if(e.key===" "){e.preventDefault();clear();index=(index+1)%buttons.length;buttons[index].classList.add("scan-highlight");buttons[index].scrollIntoView({block:"nearest"})}
  else if(index>=0){e.preventDefault();buttons[index].click();clear();index=-1}
 });
})();
