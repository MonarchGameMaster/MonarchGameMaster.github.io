/* MONARCH — shared dungeon fight, with the original class engine as local action calculator. */
(function(){
'use strict';
const BIG=1e12, N=x=>Number(x)||0, F=x=>Math.round(N(x)).toLocaleString('ru-RU');
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>String(window.monarchCloud?.uid??window.__mUid??window.Telegram?.WebApp?.initDataUnsafe?.user?.id??'');
const character=()=>{try{return JSON.parse(localStorage.getItem('monarch_chars_v1')||'{}').active||'c1'}catch(e){return 'c1'}};
const toast=x=>window.monarchV4Toast?.(x);
let live=null, pending=null, depth=0, damageDepth=0, drawing=false, launching=false, suppressSave=false, sending=false, syncOffset=0, lastShown='', lastSend=0;
const C=()=>state.partyCombat;
const active=()=>!!(state.partyActive&&C()&&live?.id===C().id&&live.status==='active');
const mine=()=>live?.players.find(m=>m.uid===uid());
const now=()=>Date.now()+syncOffset;
const maxDummy=()=>Math.max(1,BIG);
function dummyHP(){return Math.max(10000000,Math.floor(BIG*Math.max(.0001,N(live?.hp)/Math.max(1,N(live?.monster?.hp)))));}
function gateRef(run=live){
 if(!run)return GATES[0];
 return run.floor?MONARCH_LEGACY_GATES[Math.min(MONARCH_LEGACY_GATES.length-1,Math.max(0,run.floor-1))]:GATES.find(g=>g.id===run.gate)||GATES[0];
}
function label(){return live?.floor?'Разрыв измерений · '+live.floor:live?.red?({normal:'Красные врата',big:'Большие Красные врата',huge:'Огромные Красные врата'}[live.red]||'Красные врата'):gateRef().location;}
function wrap(n,fn){const old=window[n];if(typeof old==='function')window[n]=fn(old);}
function hook(n,fn){if(window.__monarchHooks?.[n]?.chain)monarchHook(n,fn);else wrap(n,fn);}
function oldBusy(){return !!(state.gateActive||state.towerBattleActive||state.farmBattleActive||state.farmGate||state.defFight||state.huntFight||state.wbRaid||state.cbFight||window.__poly?.on);}
function stopEngine(){try{stopAutoTimer();}catch(e){}state.auto=false;state.autoRun=false;}
function initialSnap(){return {gid:state.selectedGateId,rank:state.gateRank,difficulty:state.gateDifficulty,stage:state.stage,enemy:state.enemy,enemyHp:state.enemyHp,red:state.redGate||null,autoRun:!!state.autoRun,autoRestart:!!state.autoRestart,gateRun:window.__gateRun||null,battleMode:state.battleMode,dq:state.daily?.p?.energy};}
function restore(){
 const t=C();if(!t)return;
 const s=t.snap||{};stopEngine();state.gateActive=false;state.necroGuardian=false;state.shieldUp=0;window.__monarchShieldOn=false;
 state.selectedGateId=s.gid||GATES[0].id;state.gateRank=s.rank||GATES[0].rank;state.gateDifficulty=s.difficulty||'normal';
 state.stage=N(s.stage);state.enemy=N(s.enemy);state.enemyHp=N(s.enemyHp);
 state.autoRun=!!s.autoRun;state.autoRestart=!!s.autoRestart;
 if(s.red)state.redGate=s.red;else delete state.redGate;
 if(s.battleMode!==undefined)state.battleMode=s.battleMode;else delete state.battleMode;
 window.__gateRun=s.gateRun||null;
 state.hp=state.maxHp;state.mp=state.maxMp;delete state.partyCombat;delete state.partyActive;pending=null;sending=false;
 if(page==='battle')page='gates';
 save();window.monarchCloudSyncNow?.();render();
}
function launch(run){
 const player=run.players.find(x=>x.uid===uid());
 if(!player||player.left||player.char!==character())return false;
 if(C()&&C().id===run.id){state.partyActive=true;state.gateActive=true;stopEngine();return true;}
 if(oldBusy())return false;
 const s=initialSnap(),energy=N(state.energy),dq=state.daily?.p?.energy;
 state.partyCombat={id:run.id,char:player.char,snap:s,auto:!!(state.autoEnabled||state.autoRun),round:0,position:-1,payload:null,pressed:0};
 state.partyActive=true;
 state.selectedGateId=gateRef(run).id;state.gateRank=gateRef(run).rank;state.gateDifficulty='normal';state.stage=0;state.enemy=0;
 state.redGate={id:state.selectedGateId,diff:'normal',size:'normal',rank:'',seed:0,at:0,towerBlock:1};
 state.hp=state.maxHp;state.mp=state.maxMp;state.autoRestart=false;
 launching=true;window.__prepOk=true;
 const log0=window.log,quiet=function(m){if(/Начат этап|открыты\./.test(String(m)))return;return log0.apply(this,arguments);};
 window.log=quiet;
 try{startGate();}catch(e){console.error('MONARCH dungeon engine start',e);}
 finally{launching=false;window.__prepOk=false;if(window.log===quiet)window.log=log0;state.energy=energy;if(dq!=null&&state.daily?.p)state.daily.p.energy=dq;}
 if(state.redGate?.towerBlock)delete state.redGate;
 if(!state.gateActive){
   // The Rift is progression-unlocked independently from the level of its reference gate.
   // Initialize the ordinary combat engine state without touching a solo stage.
   state.gateActive=true;state.enemy=0;state.enemyHp=dummyHP();
   try{window.monarchReaperBegin150?.();window.monarchThornBegin150?.();}catch(e){}
 }
 stopEngine();state.enemyHp=dummyHP();page='battle';return true;
}
function applyReceipts(receipts){
 if(!Array.isArray(receipts)||!window.monarchCloud?.ready)return;
 let ids=Array.isArray(state.partyReceipts)?state.partyReceipts:[],done=new Set(ids);
 const arr=receipts.filter(x=>x&&x.char===character()&&!done.has(x.id)&&typeof x.id==='string');
 if(!arr.length)return;
 for(const r of arr){
  // The hero record and its marker are written as one local save. Prevent nested
  // log/checkLevel/loot saves from publishing a half-applied receipt.
  const snapshot=structuredClone(state);suppressSave=true;
  try{
   if(r.kind==='energy'){
    state.energy=Math.max(0,N(state.energy)-N(r.amount));
    if(state.daily?.p)state.daily.p.energy=N(state.daily.p.energy)+N(r.amount);
    log('Группа: −'+N(r.amount)+' энергии за этап.');
   }else if(r.kind==='reward'){
    const earnedGold=typeof professionGold==='function'?professionGold(N(r.gold)):N(r.gold);state.gold=N(state.gold)+earnedGold;state.xp=N(state.xp)+N(r.xp);
    state.varsStones=N(state.varsStones)+N(r.vars);if(typeof professionStoneXp==='function')professionStoneXp(N(r.vars));state.potions=N(state.potions)+N(r.potions);state.manaPotions=N(state.manaPotions)+N(r.manaPotions);
    state.premiumCurrency=N(state.premiumCurrency)+N(r.premium);state.skillScrolls=N(state.skillScrolls)+N(r.skillScrolls);state.protScrolls=N(state.protScrolls)+N(r.protScrolls);state.safeScrolls=N(state.safeScrolls)+N(r.safeScrolls);state.towerSeals=N(state.towerSeals)+N(r.seals);
    const g=GATES.find(g=>g.id===r.gate)||gateRef(),tiers=Array.isArray(r.tiers)?r.tiers:[];
    for(let i=0;i<tiers.length;i++){
     const t=Math.max(1,Math.min(7,Math.floor(N(tiers[i]))));let seed=2166136261;
     for(const c of r.id+':'+i){seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;}
     const random=Math.random;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
     try{const item=monarchNewItem(MONARCH_RARITIES[t-1],g);item.id='party_'+r.id.replace(/[^a-zA-Z0-9]/g,'_')+'_'+i;monarchGive(item,'групповые врата');}
     finally{Math.random=random;}
    }
    if(r.completed){
     state.completedRuns=N(state.completedRuns)+1;
     state.gateDifficultyProgress=state.gateDifficultyProgress||{};const q=state.gateDifficultyProgress[r.gate]||(state.gateDifficultyProgress[r.gate]={});q.normal=N(q.normal)+1;
     if(r.red){state.redGatesCleared=N(state.redGatesCleared)+1;state.redCleared=state.redCleared||{};state.redCleared[r.red]=N(state.redCleared[r.red])+1;}
    }
    if(r.rift){
     const f=N(r.rift);state.towerWins=N(state.towerWins)+1;state.towerBest=Math.max(N(state.towerBest),f);state.riftRecord=Math.max(N(state.riftRecord),f);
     if(N(state.towerFloor)===f)state.towerFloor=f+1;
     state.towerMilestones=Array.isArray(state.towerMilestones)?state.towerMilestones:[];
     if(f%25===0&&!state.towerMilestones.includes(f)){state.towerMilestones.push(f);state.gold+=typeof professionGold==='function'?professionGold(Math.floor(1200+f*45)):Math.floor(1200+f*45);state.towerSeals+=5;state.potions++;state.manaPotions++;}
    }
    if(state.daily?.p){state.daily.p.kills=N(state.daily.p.kills)+(r.rift?9:7);if(r.completed)state.daily.p.gates=N(state.daily.p.gates)+1;}
    checkLevel();log('Групповая награда: '+F(earnedGold)+' золота · '+F(r.xp)+' опыта'+(tiers.length?' · предметов '+tiers.length:'')+'.');
   }else continue;
   state.partyReceipts=Array.isArray(state.partyReceipts)?state.partyReceipts:[];state.partyReceipts.push(r.id);done.add(r.id);
  }catch(e){state=snapshot;console.error('MONARCH party receipt',e);toast('Не удалось применить награду. Повторим после синхронизации.');}
  finally{suppressSave=false;}
  if(save()===false)break;
 }
 window.monarchCloudSyncNow?.();
}
hook('save',old=>function(){if(suppressSave)return true;return old.apply(this,arguments);});
function showEvent(run){
 const a=run.last;if(!a||lastShown===run.id+':'+a.round)return;
 lastShown=run.id+':'+a.round;
 const lines=(a.actions||[]).map(x=>x.name+': '+x.label+(x.damage?' −'+F(x.damage)+' HP':'')+(x.support?' · поддержка':''));
 const hits=(a.hits||[]).map(x=>{const p=run.players.find(m=>m.uid===x.uid);return (p?.name||'Игрок')+' получает '+F(x.damage)+' урона'+(x.dead?' · пал':'');});
 if(C()?.round>0){for(const line of lines.concat(hits))log(line);if(a.kill)log('Побеждён: '+a.monster+(a.stageCleared?' · этап завершён':''));}
 if(a.kill&&page==='battle'){try{battleFeedback('enemy','shake');}catch(e){}}
}
function receive(run,receipts,serverNow,party){
 if(Number.isFinite(serverNow))syncOffset=serverNow*1000-Date.now();
 applyReceipts(receipts);
 if(!run){if(C())restore();live=null;return;}
 if(live?.id===run.id&&run.round<live.round)return;
 if(live?.id===run.id&&run.round===live.round&&live.status!=='active'&&run.status==='active')return;
 live=run;
 if(run.status!=='active'){
  if(C()?.id===run.id){const win=run.status==='won';showEvent(run);restore();toast(win?'Совместное прохождение завершено!':'Групповой бой завершён.');}
  return;
 }
 const p=mine();if(!p||p.left||p.char!==character()){if(C())restore();return;}
 if(!C()&&!launch(run))return;
 if(C()?.id!==run.id)return;
 state.partyActive=true;state.gateActive=true;stopEngine();
 const t=C(),changed=t.round!==run.round||t.position!==run.position;
 if(changed){
  if(pending&&pending.round!==run.round)pending=null;
  t.payload=t.payload?.round===run.round?t.payload:null;
  t.round=run.round;t.position=run.position;t.pressed=t.payload?run.round:0;
  state.stage=run.monster.stage;state.enemy=run.monster.index;state.enemyHp=dummyHP();
  state.hp=Math.max(1,Math.round(p.hp/p.maxHp*state.maxHp));state.mp=Math.max(0,Math.round(p.mp/p.maxMp*state.maxMp));
  showEvent(run);save();if(page==='battle')render();
 }else if(!pending){
  if(p.acted){t.payload=null;t.pressed=run.round;}
  state.hp=Math.max(1,Math.round(p.hp/p.maxHp*state.maxHp));state.mp=Math.max(0,Math.round(p.mp/p.maxMp*state.maxMp));state.enemyHp=dummyHP();
 }
 if(p.acted&&t.payload)t.payload=null;
 if(t.payload&&!p.acted&&!pending)sendPayload();
 if(page==='battle')paint();
}
function canAct(){const p=mine(),t=C();return active()&&!launching&&!pending&&p&&p.hp>0&&!p.acted&&t.pressed!==live.round&&now()<=live.chooseUntil*1000+800;}
function makeLabel(kind,args){if(kind==='potion')return 'Зелье HP';if(kind==='mana')return 'Зелье MP';if(kind==='skill')return String(args[0]||'Навык');if(kind==='ultimate'){try{return classInfo(state.className).ult||'Ультимейт'}catch(e){return 'Ультимейт'}}return kind==='shield'?'Щит':kind==='pair'?'Парный удар':'Атака';}
function begin(kind,fn,ctx,args){
 if(!state.partyActive)return fn.apply(ctx,args);
 if(depth>0||launching)return fn.apply(ctx,args);
 if(!canAct()){if(page==='battle')paint();return;}
 const t=C(),p={round:live.round,run:live.id,kind,label:makeLabel(kind,args),damage:0,start:Date.now(),hp:N(state.hp),mp:N(state.mp),cd:JSON.stringify(state.cdReady||{}),enemy:false,done:false};
 pending=p;t.pressed=live.round;state.enemyHp=dummyHP();
 depth++;
 try{fn.apply(ctx,args);}catch(e){console.error('MONARCH party action',e);}
 finally{depth--;}
 if(page==='battle')paint();
 settle(p);return true;
}
function settle(p){
 let last=-1,stable=0;
 const tick=()=>{
  if(pending!==p||!active()||live.round!==p.round){if(pending===p)pending=null;return;}
  const elapsed=Date.now()-p.start;
  if(p.damage===last)stable+=1;else stable=0;last=p.damage;
  const anim=!!window.seiUltPlaying?.();
  if(elapsed<4200&&(elapsed<1900||stable<2||anim)){setTimeout(tick,220);return;}
  const used=p.damage>0||N(state.mp)!==p.mp||N(state.hp)!==p.hp||JSON.stringify(state.cdReady||{})!==p.cd||p.enemy||p.kind==='basic';
  if(!used){pending=null;C().pressed=0;save();if(page==='battle')paint();return;}
  if(!p.enemy){try{enemyTurn();}catch(e){}}
  const m=mine(),cost=Math.max(1,N(state.maxHp)),mpmax=Math.max(1,N(state.maxMp));
  C().payload={run:p.run,round:p.round,kind:p.kind,label:p.label,damage:Math.max(0,Math.round(p.damage)),
     mp:Math.round(N(state.mp)/mpmax*m.maxMp),selfHeal:Math.max(0,Math.round((N(state.hp)-p.hp)/cost*m.maxHp))};
  pending=null;state.enemyHp=dummyHP();save();sendPayload();if(page==='battle')paint();
 };
 setTimeout(tick,350);
}
async function sendPayload(){
 const t=C(),payload=t?.payload;
 if(sending||!payload||!active()||Date.now()-lastSend<600)return;
 sending=true;lastSend=Date.now();
 try{
 const j=await window.monarchDungeonParty.action(payload);
 if(!j.ok&&j.err==='party_run'&&C()===t)t.payload=null;
 }finally{sending=false;}
}
for(const [n,k] of [['playerAttack','basic'],['useSkill','skill'],['useUltimate','ultimate'],['useBattlePotion','potion'],['useBattleMana','mana']]){
 hook(n,old=>function(){return begin(k,old,this,arguments);});
}
wrap('monarchManualAttack',old=>function(){return begin('basic',old,this,arguments);});
wrap('monarchShield',old=>function(){return begin('shield',old,this,arguments);});
// The first of two puppet skill selections doesn't consume a turn. Begin capture
// only when the original pair handler commits the pair (its busy flag flips).
for(const [name,busy] of [['ariettePick','__arPairBusy'],['thornPick','__tgPairBusy']]){
 wrap(name,old=>function(){
  if(!state.partyActive||depth>0)return old.apply(this,arguments);
  if(!canAct())return;
  const pre=window[busy],p={round:live.round,run:live.id,kind:'pair',label:'Парный удар',damage:0,start:Date.now(),hp:N(state.hp),mp:N(state.mp),cd:JSON.stringify(state.cdReady||{}),enemy:false};
  pending=p;depth++;try{old.apply(this,arguments);}finally{depth--;}
  if(!pre&&!window[busy]&&!p.damage&&N(state.mp)===p.mp){pending=null;return;}
  C().pressed=live.round;settle(p);
 });
}
hook('damageEnemy',old=>function(){
 if(!state.partyActive)return old.apply(this,arguments);
 if(!active()||!pending||pending.round!==live.round)return;
 const root=damageDepth++===0,hp=N(state.enemyHp);let r;
 try{r=old.apply(this,arguments);}
 finally{damageDepth--;if(root&&pending){pending.damage+=Math.max(0,hp-N(state.enemyHp));if(N(state.enemyHp)<1000000)state.enemyHp=dummyHP();}}
 return r;
});
hook('enemyTurn',old=>function(){
 if(!state.partyActive)return old.apply(this,arguments);
 if(!active()||!pending||pending.enemy)return;
 pending.enemy=true;
 const hp=N(state.hp),flag=window.__monarchShieldOn,log0=window.log;
 const quiet=function(m){if(/бьёт в щит|наносит \d+ урона/.test(String(m)))return;return log0.apply(this,arguments);};
 window.__monarchShieldOn=true;window.log=quiet;
 try{return old.apply(this,arguments);}
 finally{if(window.log===quiet)window.log=log0;window.__monarchShieldOn=flag;state.hp=Math.max(hp,N(state.hp));state.gateActive=true;}
});
hook('completeStage',old=>function(){if(state.partyActive)return;return old.apply(this,arguments);});
hook('stopGate',old=>function(){if(state.partyActive){window.monarchDungeonParty.act('leave');return;}return old.apply(this,arguments);});
hook('startAutoTimer',old=>function(){if(state.partyActive){state.auto=false;return;}return old.apply(this,arguments);});
wrap('toggleCurrentAuto',old=>function(){if(state.partyActive){if(C()){C().auto=!C().auto;save();paint();}return;}return old.apply(this,arguments);});
wrap('currentGate',old=>function(){if(active()&&!launching)return gateRef();return old.apply(this,arguments);});
wrap('currentMonster',old=>function(){
 if(!active())return old.apply(this,arguments);
 const x=live.monster,g=gateRef();
 // Enemy names and faction come from the server. Original sprites are selected by existing name lookup.
 return [x.name,x.icon,x.hp,x.atk/(1+Math.pow(Math.max(1,g.level),.75)*.018)/Math.max(.1,g.mult),x.level,x.faction,!!x.guardian];
});
wrap('currentMonsterFactionKey',old=>function(){return active()?(live.monster.race||live.monster.faction):old.apply(this,arguments);});
wrap('monsterMaxHp',old=>function(){return active()?(drawing?live.monster.hp:maxDummy()):old.apply(this,arguments);});
wrap('gateLocationName',old=>function(){return active()?label():old.apply(this,arguments);});
wrap('monarchRegularGateDeathMode',old=>function(){return state.partyActive?false:old.apply(this,arguments);});
for(const n of ['startGate','towerStart','monarchFarmStart','monarchDefFight','monarchHuntFightStart','monarchPolyEnter']){
 hook(n,old=>function(){if(state.partyActive&&!launching){page='battle';render();return;}if(!launching&&window.monarchDungeonParty.party()?.members?.some(m=>m.uid===uid()&&m.ready)&&window.monarchDungeonParty.run()?.status!=='active'){toast('Сними готовность в пати перед одиночным боем.');return;}return old.apply(this,arguments);});
}
function teamHTML(){
 const p=mine(),t=C(),left=Math.max(0,Math.ceil((live.chooseUntil*1000-now())/1000));
 const acted=live.players.filter(x=>!x.left&&x.hp>0&&x.acted).length,alive=live.players.filter(x=>!x.left&&x.hp>0).length;
 return '<section class="mp-battle-team"><div class="mp-title"><b>'+E(label())+' · '+(live.floor?'бой '+(live.position+1)+'/9':'этап '+(live.monster.stage+1)+'/3 · '+(live.monster.index+1)+'/7')+'</b><span>Раунд '+live.round+'</span></div>'+
 '<div class="mp-battle-members" style="--mp-count:'+live.capacity+'">'+live.players.map(m=>{let src='';try{src=(m.uid===uid()?classBattleArt(m.cls):classArt(m.cls))||classArt(m.cls);}catch(e){}const hp=Math.max(0,Math.min(100,m.hp/m.maxHp*100)),mp=Math.max(0,Math.min(100,m.mp/m.maxMp*100));return '<div class="mp-fighter '+(m.uid===uid()?'me':'')+(m.hp<=0||m.left?' dead':'')+'">'+
 (src?'<img loading="lazy" src="'+E(src)+'" alt="">':'')+'<b>'+E(m.uid===uid()?'Вы':m.name)+'</b><small>'+E(m.cls)+'</small><div class="mp-hp"><i style="width:'+hp+'%"></i></div><div class="mp-mp"><i style="width:'+mp+'%"></i></div><small>'+ (m.left?'Вышел':m.hp<=0?'Пал':m.acted?'Готов':'Выбирает')+'</small></div>';}).join('')+'</div>'+
 '<div class="mp-turn"><span id="mp-round-clock">'+(p?.hp<=0?'Ожидание конца этапа':p?.acted?'Действие принято · '+acted+'/'+alive:t?.pressed===live.round?'Выполняется действие…':'Выбери действие · '+left+' с')+'</span><button onclick="monarchDungeonBattle.toggleAuto()">'+(t?.auto?'Автобой: вкл':'Автобой: выкл')+'</button></div></section>';
}
hook('battleScene',old=>function(){
 if(!active())return old.apply(this,arguments);
 const real=state.enemyHp,realHp=state.hp;drawing=true;state.enemyHp=live.hp;if(mine()?.hp===0)state.hp=0;
 let html;
 try{html=old.apply(this,arguments);}finally{drawing=false;state.enemyHp=real;state.hp=realHp;}
 return '<div id="mp-team-wrap">'+teamHTML()+'</div>'+String(html);
});
function paint(){
 if(!active()||page!=='battle')return;
 const el=document.getElementById('mp-team-wrap');if(el){const html=teamHTML();if(el.innerHTML!==html)el.innerHTML=html;}
 const locked=!canAct();
 const screen=document.querySelector('#view .battle-screen');if(screen){screen.classList.toggle('mp-waiting',locked);
 // Do not overwrite the engine's own mana/CD disabled flags. Capture hover/click
 // is handled by the action hooks, and class stance switches remain accessible.
 }
}
function doAuto(){
 if(!canAct())return;
 let n=null;
 try{if(state.fullAuto)n=window.monarchAutoPick?.((state.skillLoadout||[]).slice(0,5));}catch(e){}
 if(n==='__shield')window.monarchShield?.();
 else if(n==='__ult')useUltimate();
 else if(n)useSkill(n);
 else window.monarchManualAttack?.();
}
function resume(){
 const r=window.monarchDungeonParty.run();if(!r||r.status!=='active')return;
 live=r;if(!C()&&!launch(r)){toast('Сначала заверши текущий бой или выбери персонажа группы.');return;}
 page='battle';render();
}
function autoLoop(){
 if(!active())return;
 if(C().payload&&!pending)sendPayload();
 if(canAct()&&!document.hidden&&(C().auto||live.chooseUntil*1000-now()<3500)){doAuto();}
 if(page==='battle')paint();
}
window.monarchDungeonBattle={receive,resume,toggleAuto(){if(C()){C().auto=!C().auto;save();paint();}},active};
setInterval(autoLoop,600);
if(state.partyActive){stopEngine();state.auto=false;try{state.gateActive=true;}catch(e){}}
})();
