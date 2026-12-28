/* Account profession choice; authenticated cooldown uses YDB/server time. */
(function(){
'use strict';
const API='https://d5d7m0qtrcmmboc59jkh.z7jmlavt.apigw.yandexcloud.net/api/me';
let loadedUid='',last=0,requesting=false;
const toast=s=>window.monarchV4Toast?.(s);
const redraw=()=>{if(typeof page!=='undefined'&&page==='work')render();};
const cloud=()=>!!window.monarchCloud?.on;
const who=()=>String(window.monarchCloud?.uid??'');
const ready=()=>cloud()&&window.monarchCloud?.ready&&['ok','saving'].includes(monarchCloud.status)&&!!who();
function migrate(){
 if(state.professionAccountVersion===1){professionUpgradeRecord(state);return false;}
 professionUpgradeRecord(state);
 let choice=PROF_IDS.includes(state.profession)?state.profession:null;
 // Merge legacy slots by the best attained progress, never duplicate their XP.
 for(const k of Object.keys(localStorage))if(/^monarch_char_c\d+$/.test(k)){
  try{const o=JSON.parse(localStorage.getItem(k)||'null');if(!o)continue;professionUpgradeRecord(o);
   if(!choice&&PROF_IDS.includes(o.profession))choice=o.profession;
   for(const id of PROF_IDS)state.professionProgress[id]=Math.max(Number(state.professionProgress[id])||0,Number(o.professionProgress[id])||0);
   if(o.workOrder&&!o.workOrder.profession){o.workOrder.profession=o.profession||choice;localStorage.setItem(k,JSON.stringify(o));}
  }catch(e){console.warn('profession migration',e);}
 }
 if(state.workOrder&&!state.workOrder.profession)state.workOrder.profession=state.profession||choice;
 state.profession=choice;state.professionAccountVersion=1;state.professionChangedAt=Number(state.professionChangedAt)||0;
 return true;
}
async function post(action,profession){
 const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),12000);
 try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:window.Telegram?.WebApp?.initData||'',action,profession}),signal:ac.signal});return await r.json();}
 finally{clearTimeout(timeout);}
}
function apply(j){
 if(!Object.hasOwn(j,'profession'))return false;
 if(j.serverNow)window.monarchProfessionClockOffset=Number(j.serverNow)-Date.now();
 const old=state.profession,changed=Number(j.changedAt)||0;
 // An existing legacy local choice is retained until a choice is explicitly reserved on server.
 const p=PROF_IDS.includes(j.profession)?j.profession:(changed?null:old);
 if(old===p&&Number(state.professionChangedAt||0)===changed)return false;
 state.profession=p;state.professionChangedAt=changed;
 if(save()===false){toast('Не удалось сохранить профессию. Обнови игру.');}
 window.monarchCloudSyncNow?.();return true;
}
async function sync(force=false){
 if(!cloud()){window.monarchProfessionSynced=true;return;}
 if(!ready()||requesting||window.monarchProfessionPending)return;
 const uid=who();if(loadedUid!==uid){last=0;window.monarchProfessionSynced=false;}
 if(!force&&Date.now()-last<30000)return;
 requesting=true;last=Date.now();
 try{
  const j=await post('profession_status');
  if(uid!==who())return;
  if(j.ok){loadedUid=uid;window.monarchProfessionSynced=true;window.monarchProfessionError=false;apply(j);}
  else{window.monarchProfessionSynced=false;window.monarchProfessionError=true;}
 }catch(e){window.monarchProfessionSynced=false;window.monarchProfessionError=true;}
 finally{requesting=false;redraw();}
}
window.monarchProfessionRefresh=()=>sync(true);
window.monarchProfessionSelect=async function(id){
 if(!professionCanSelect(id))return;
 if(!confirm((state.profession?'Сменить профессию на ':'Выбрать профессию ')+PROF_NAMES[id]+'? Следующий выбор будет доступен через 30 дней.'))return;
 window.monarchProfessionPending=true;redraw();
 try{
  if(cloud()){
   if(!ready())throw Error('cloud');
   const uid=who(),j=await post('profession_select',id);if(uid!==who())return;
   if(!j.ok){apply(j);toast(({cooldown:'Сменить профессию пока нельзя.',work:'Сначала забери результат всех рабочих смен.',save:'Дождись сохранения персонажа.'})[j.err]||'Не удалось выбрать профессию. Попробуй позже.');return;}
   apply(j);
  }else{
   const prev=[state.profession,state.professionChangedAt];state.profession=id;state.professionChangedAt=Date.now();
   if(save()===false){[state.profession,state.professionChangedAt]=prev;throw Error('save');}
  }
  toast('Выбрана профессия: '+PROF_NAMES[id]);
 }catch(e){toast('Не удалось подтвердить выбор. Проверь подключение.');}
 finally{window.monarchProfessionPending=false;redraw();if(cloud())sync(true);}
};
function boot(){
 if(cloud()&&!window.monarchCloud?.ready)return;
 if(migrate()){try{save();}catch(e){console.warn('profession save',e);}}
 sync(true);
}
window.addEventListener('monarch-cloud-initialized',boot);
boot();
try{monarchHook('render',prev=>function(){const r=prev.apply(this,arguments);if(typeof page!=='undefined'&&page==='work'&&!requesting)sync();return r;});}catch(e){console.warn('profession render',e);}
setInterval(()=>{if(!document.hidden){if(state.professionAccountVersion!==1)boot();if(typeof page!=='undefined'&&page==='work')sync();}},30000);
})();
