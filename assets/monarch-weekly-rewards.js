/* MONARCH — server-issued weekly mail. Account-wide receipt markers use the
   existing cloud payment history (balance and receipt are saved together). */
(function(){
'use strict';
const API='https://d5d7m0qtrcmmboc59jkh.z7jmlavt.apigw.yandexcloud.net/api/me';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=x=>Math.max(0,Math.floor(Number(x)||0)),F=x=>N(x).toLocaleString('ru-RU');
const names={xp:'Опыт',power:'Мощь',gates:'Врата',red:'Красные врата',rift:'Разрыв измерений',defense:'Защита населения',boss:'Боссы',world:'Мировые боссы',clan:'Клановые боссы',world_damage:'Урон мировым боссам',guild_xp:'Опыт гильдий',guild_power:'Мощь гильдий',guild_boss:'Боссы гильдий'};
const echo={5:'Легендарное эхо',6:'Мифическое эхо',7:'Божественное эхо'};
let mails=[],owner='',busy=false,loading=false,last=0,err='';
const who=()=>window.monarchCloud?.ready&&monarchCloud.uid!=null?String(monarchCloud.uid):'';
const ready=()=>!!who()&&['ok','saving'].includes(monarchCloud.status)&&!window.__monarchCharSwitching;
const safe=()=>ready()&&!state.gateActive&&!state.partyActive&&!state.towerBattleActive&&!state.farmBattleActive&&!state.farmGate&&!state.defFight&&!state.huntFight&&!state.wbRaid&&!state.wbFight&&!state.cbFight&&!window.__poly?.on;
const done=()=>new Set(window.monarchAccountPaymentHistory?.()||state.payApplied||[]);
function sync(){const u=who();if(u!==owner){owner=u;mails=[];last=0;err='';}return u;}
const valid=m=>m&&typeof m.id==='string'&&(
 (['personal','guild'].includes(m.kind)&&new RegExp('^weekly:[0-9]+:'+m.kind+'$').test(m.id)&&Number.isSafeInteger(m.rank)&&m.rank>=1&&m.rank<=(m.kind==='guild'?3:100))||
 (['referrer','invitee'].includes(m.kind)&&new RegExp('^referral:[0-9]+:'+m.kind+'$').test(m.id)&&Number.isSafeInteger(m.safe)&&m.safe>=0&&m.safe<=5)
 )&&['crystals','gold','vars','echo','prot','scrolls','keys'].every(k=>Number.isSafeInteger(m[k])&&m[k]>=0&&m[k]<=1000000)&&(!m.echo||[5,6,7].includes(m.echoTier));
const pending=()=>{sync();const d=done();return mails.filter(m=>!m.claimed&&!d.has(m.id));};
function notify(){try{window.monarchWeeklyMailChanged?.();}catch(e){console.warn('weekly mail refresh',e);}}
async function refresh(force=false,quiet=false){
 const u=sync();if(!u||loading||!force&&Date.now()-last<60000)return;
 loading=true;
 const ac=new AbortController(),timeout=setTimeout(()=>ac.abort(),12000);
 try{
  const initData=window.Telegram?.WebApp?.initData||'';
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData,action:'weekly_mail'}),signal:ac.signal});
  const j=await r.json();if(u!==sync())return;
  if(!j.ok||!Array.isArray(j.mail))throw Error('mail');
  const next=j.mail.filter(valid);const changed=JSON.stringify(next)!==JSON.stringify(mails)||!!err;
  mails=next;err='';last=Date.now();if(changed&&!quiet)notify();
 }catch(e){if(u===sync()){err='Не удалось загрузить награды.';last=Date.now();if(!quiet)notify();}}
 finally{clearTimeout(timeout);loading=false;}
}
function rewardItems(m){return [[m.crystals,'Кристаллы'],[m.gold,'Золото'],[m.vars,'Камни Варса'],[m.echo,echo[m.echoTier]||'Эхо'],[m.prot,'Свитки защиты заточки'],[m.safe,'Свитки защиты от разрушения'],[m.scrolls,'Свитки заточки навыка'],[m.keys,'Ключи премиум-класса']].filter(x=>x[0]>0);}
function html(){
 sync();const d=done();
 const entries=mails.filter(m=>!m.claimed&&!d.has(m.id));
 return (err?'<p class="lm-msg">'+E(err)+' <button data-weekly-refresh>Повторить</button></p>':'')+entries.map(m=>{
  const weekly=m.kind==='personal'||m.kind==='guild';
  const date=new Date((weekly?m.week:m.created)*1000).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric'});
  const title=weekly?(m.kind==='guild'?'Награда гильдии '+m.name:'Личный рейтинг')+' · '+F(m.rank)+' место':m.kind==='referrer'?'Награда за приглашение: '+m.name:'Награда за активацию кода';
  return '<article class="lm-weekly"><small>'+E((weekly?'Недельный рейтинг с ':'Реферальная система · ')+date)+'</small><h3>'+E(title)+'</h3><p>'+E(weekly?(names[m.category]||m.category):m.kind==='referrer'?'Приглашённый достиг 30 уровня':'Пригласил: '+m.name)+'</p><div class="lm-weekly-loot">'+rewardItems(m).map(([v,n])=>'<div><span>'+E(n)+'</span><b>×'+F(v)+'</b></div>').join('')+'</div><button data-weekly-claim="'+E(m.id)+'" '+(busy||!safe()?'disabled':'')+'>Забрать награду</button></article>';
 }).join('');
}
function claim(id=null,quiet=false){
 if(busy||!safe())return 0;
 const selected=pending().filter(m=>!id||id===m.id);if(!selected.length)return 0;
 const before=JSON.parse(JSON.stringify(state)),history=done();
 busy=true;
 try{
  for(const m of selected){
   if(history.has(m.id))continue;
   for(const [field,n] of [['premiumCurrency',m.crystals],['gold',m.gold],['varsStones',m.vars],['protScrolls',m.prot],['safeScrolls',m.safe],['skillScrolls',m.scrolls],['premiumClassTokens',m.keys]])if(n>0)state[field]=N(state[field])+n;
   if(m.echo){if(!state.echo||typeof state.echo!=='object'||Array.isArray(state.echo))state.echo={};state.echo[m.echoTier]=N(state.echo[m.echoTier])+m.echo;}
   history.add(m.id);
  }
  state.payApplied=[...history]; // also shared when switching characters
  if(save()===false)throw Error('save');
 }catch(e){
  for(const k of Object.keys(state))if(!Object.hasOwn(before,k))delete state[k];
  Object.assign(state,before);
  window.monarchV4Toast?.('Не удалось сохранить награду. Попробуй ещё раз.');
  return 0;
 }finally{busy=false;}
 try{window.monarchCloudSyncNow?.();}catch(e){console.warn('weekly reward sync',e);}
 if(!quiet){notify();window.monarchV4Toast?.('Награда получена');}
 return selected.length;
}
window.monarchWeeklyRewards={refresh,html,count:()=>pending().length,claim,claimAll:()=>claim(null,true),safe};
document.addEventListener('click',e=>{
 const b=e.target.closest?.('[data-weekly-claim],[data-weekly-refresh]');if(!b||b.disabled)return;
 if(b.hasAttribute('data-weekly-refresh')){refresh(true);return;}claim(b.dataset.weeklyClaim);
});
window.addEventListener('monarch-cloud-initialized',()=>refresh(true));
if(who())refresh(true);
setInterval(()=>{if(!document.hidden&&who())refresh();},60000);
})();
