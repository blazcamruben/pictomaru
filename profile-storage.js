"use strict";
(function(){
 const ACTIVE="pictomaru-profile-active-v1";
 const SCOPED=new Set(["pictomaru-world-v1","pictomaru-agenda-v1","pictomaru-settings-v1","pictomaru-custom-phrases-v1","pictomaru-favorites-v1","pictomaru-mood-v1","pictomaru-activities-v1","pictomaru-games-level","pictomaru-usage-v1","pictomaru-stories-custom-v1","pictomaru-achievements-v1","pictomaru-arasaac-favorites-v1","pictomaru-routines-v1","pictomaru-progress-v1","pictomaru-goals-v1"]);
 const original={getItem:Storage.prototype.getItem,setItem:Storage.prototype.setItem,removeItem:Storage.prototype.removeItem};
 function key(k){if(!SCOPED.has(k))return k;const id=original.getItem.call(localStorage,ACTIVE)||"default";return id==="default"?k:"pictomaru-profile-data:"+encodeURIComponent(id)+":"+k}
 Storage.prototype.getItem=function(k){return original.getItem.call(this,this===localStorage?key(k):k)};
 Storage.prototype.setItem=function(k,v){return original.setItem.call(this,this===localStorage?key(k):k,v)};
 Storage.prototype.removeItem=function(k){return original.removeItem.call(this,this===localStorage?key(k):k)};
 window.PICTOMARU_PROFILE_STORAGE={keys:[...SCOPED],active:()=>original.getItem.call(localStorage,ACTIVE)||"default",physicalKey:key};
})();