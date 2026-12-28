/* MONARCH — dungeon party lobby (separate from world boss parties). */
(function(){
'use strict';
const API='https://d5d7m0qtrcmmboc59jkh.z7jmlavt.apigw.yandexcloud.net/api/me';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const Nrev=x=>Number(x?.rev)||0;
const errors={party_unavailable:'Сервер групп пока недоступен. Попробуй позже.',party_save:'Сначала сохрани персонажа в облаке.',party_level:'Недостаточный уровень для этих врат.',party_size:'Выбери от 2 до 4 игроков.',party_already:'Ты уже состоишь в группе.',party_full:'Группа уже заполнена.',party_missing:'Группа закрыта или срок ожидания истёк.',party_code:'Введи действующий код группы.',party_leader:'Действие доступно лидеру.',party_member:'Участник больше не в группе.',party_retry:'Не удалось создать группу. Повтори попытку.',party_invite_limit:'Слишком много приглашений. Подожди немного.',party_not_ready:'Не все участники готовы.',party_busy:'Один из участников занят другим боем. Дождитесь сохранения.',party_energy:'Каждому участнику нужно 6 энергии на полное прохождение.',party_character:'Персонаж изменился. Подтвердите готовность заново.',party_rift:'Это измерение ещё не открыто.',party_in_battle:'Группа уже в бою.',party_run:'Рейд завершён или изменился.',party_chat_none:'Ты не состоишь в пати.',party_chat_changed:'Состав группы изменился. Открой чат заново.',party_chat_text:'В чате пати пока доступны текстовые сообщения.',auth:'Войди через Telegram или веб-аккаунт.',network:'Нет связи с сервером.'};
const D={mode:'solo',count:4,gate:null,party:null,groups:[],invites:[],code:'',public:true,loading:false,known:false,error:'',busy:false,adAfter:0,serverOffset:0};
const uid=()=>String(window.monarchCloud?.uid??window.__mUid??window.Telegram?.WebApp?.initDataUnsafe?.user?.id??'');
const active=()=>!!(state.gateActive||state.towerBattleActive||state.farmBattleActive||state.farmGate||state.defFight||state.huntFight||state.wbRaid||state.cbFight||window.__poly?.on);
const auth=()=>window.Telegram?.WebApp?.initData||'';
const ready=()=>auth()&&window.monarchCloud?.ready&&!window.__monarchCharSwitching&&!active();
const live=()=>D.party?.run?.status==='active';
const gateName=id=>{if(/^R-\d+$/.test(id))return 'Разрыв измерений · '+id.slice(2);const g=GATES.find(g=>g.id===id);return g?g.location+' · '+g.id:id;};
const secondsLeft=()=>Math.max(0,Math.ceil(D.adAfter-(Date.now()/1000+D.serverOffset)));
const adLabel=()=>secondsLeft()?'Повтор через '+secondsLeft()+' с':'Отослать в чат';
const selected=(v)=>v?' on':'';
const disabled=(v)=>v?' disabled':'';
const inView=()=>typeof page!=='undefined'&&page==='gates'&&D.mode==='party';
function draw(){if(!inView())return;const el=document.getElementById('monarch-dungeon-lobby');if(el){const html=lobby();if(el.innerHTML!==html){const focused=document.activeElement?.id==='mp-code';const start=focused?document.activeElement.selectionStart:null;el.innerHTML=html;if(focused){const inp=document.getElementById('mp-code');if(inp){inp.focus({preventScroll:true});try{inp.setSelectionRange(start,start);}catch(e){}}}}}}
let shownInvite='';
function notifyInvite(){const item=D.invites[0];if(!item||D.party){document.getElementById('mp-invite-toast')?.remove();return;}if(shownInvite===item.pid)return;shownInvite=item.pid;
 if(typeof document.createElement!=='function'||!document.body)return;
 document.getElementById('mp-invite-toast')?.remove();
 const el=document.createElement('div');el.id='mp-invite-toast';el.innerHTML='<b>Приглашение в пати</b><span>'+E(item.leader)+' · '+E(gateName(item.gate))+'</span><button>Открыть</button><button aria-label="Закрыть">×</button>';
 const bs=el.querySelectorAll('button');bs[0].onclick=()=>{el.remove();D.mode='party';go('gates');repaint();};bs[1].onclick=()=>el.remove();document.body.appendChild(el);
}
function repaint(){if(typeof page!=='undefined'&&page==='gates')render();}
function statusText(){return D.error?'<div role="status" class="mp-error">'+E(D.error)+'</div>':'';}
function header(){
 const busy=active()&&!state.partyActive;
 return '<section class="mp-panel mp-selector"><div class="mp-segments" role="group" aria-label="Режим врат">'+
 '<button class="'+selected(D.mode==='solo')+'" aria-pressed="'+(D.mode==='solo')+'" onclick="monarchDungeonParty.setMode(\'solo\')">Одиночные бои</button>'+
 '<button class="'+selected(D.mode==='party')+'" aria-pressed="'+(D.mode==='party')+'" onclick="monarchDungeonParty.setMode(\'party\')"'+disabled(busy&&D.mode!=='party')+'>В пати</button></div>'+
 (D.mode==='party'?'<div class="mp-size"><span>Размер группы</span><div class="mp-segments" role="group" aria-label="Размер группы">'+[2,3,4].map(n=>'<button class="'+selected(D.count===n)+'" aria-pressed="'+(D.count===n)+'" onclick="monarchDungeonParty.setCount('+n+')"'+disabled(!!D.party||D.busy||D.loading)+'>'+n+' игрока</button>').join('')+'</div></div>':'')+'</section>';
}
function lobby(){
 if(D.mode!=='party')return '';
 if(!auth())return '<section class="mp-panel"><b>Группы</b><p class="mp-muted">Войди в аккаунт, чтобы найти участников.</p></section>';
 if(!window.monarchCloud?.ready)return '<section class="mp-panel"><b>Группы</b><p class="mp-muted">Загрузка облачного сохранения…</p></section>';
 const P=D.party, busy=D.busy||D.loading, can=!!ready(), run=P?.run;
 const invites=D.invites.filter(g=>!P).map(g=>'<div class="mp-open"><div><b>'+E(g.leader)+'</b><small>'+E(gateName(g.gate))+' · '+E(g.capacity)+' игрока</small></div><button onclick="monarchDungeonParty.act(\'join\',{pid:\''+E(g.pid)+'\'})"'+disabled(busy||!can)+'>Принять</button><button onclick="monarchDungeonParty.act(\'dismiss\',{pid:\''+E(g.pid)+'\'})"'+disabled(busy)+'>×</button></div>').join('');
 if(P){
 const me=P.members.find(m=>m.uid===uid()), leader=P.leader===uid(), s=P.scale||{};
 const slots=Array.from({length:P.capacity},(_,i)=>{const m=P.members[i];if(!m)return '<div class="mp-member mp-empty"><span>＋</span><small>Свободное место</small></div>';
 const cls=typeof monarchDisplayClass153==='function'?monarchDisplayClass153(m.cls):m.cls;
 return '<div class="mp-member"><div><b>'+E(m.uid===uid()?'Вы':m.name)+(m.uid===P.leader?' <span class="mp-crown">♛</span>':'')+'</b><small>'+E(cls)+' · ур. '+E(m.level)+'</small></div><span class="mp-state '+(m.ready?'mp-ok':'')+'">'+(m.ready?'Готов':'Не готов')+'</span>'+
 (leader&&m.uid!==uid()&&!live()?'<button class="mp-kick" aria-label="Исключить '+E(m.name)+'" onclick="monarchDungeonParty.act(\'kick\',{uid:\''+E(m.uid)+'\'})"'+disabled(busy)+'>×</button>':'')+'</div>';}).join('');
 return '<section class="mp-panel"><div class="mp-title"><b>'+E(gateName(P.gate))+'</b><span>'+P.members.length+'/'+P.capacity+'</span></div>'+
 '<div class="mp-code-row"><span>Код группы <b>'+E(P.pid)+'</b></span><button onclick="monarchDungeonParty.copy()">Копировать</button>'+ (leader&&!live()&&P.members.length<P.capacity?'<button id="mp-advertise" class="mp-main" onclick="monarchDungeonParty.advertise()"'+disabled(D.busy||!can||secondsLeft()>0)+'>'+adLabel()+'</button>':'')+'</div>'+
 '<button class="mp-full" onclick="monarchDungeonParty.openChat()">Чат пати</button>'+
 '<div class="mp-members">'+slots+'</div>'+
 '<p class="mp-muted">HP ×'+E(s.hp)+' · Атака ×'+E(s.attack)+' · Защита ×'+E(s.defense)+'<br>Личный опыт +'+E(s.xpBonus)+'% · добыча +'+E(s.lootBonus)+'%</p>'+
 (leader&&!live()?'<label class="mp-check"><input type="checkbox" '+(P.public?'checked':'')+disabled(busy)+' onchange="monarchDungeonParty.act(\'public\',{value:this.checked})"> Открытая группа</label>':'')+
 (run&&run.status==='active'?'<div class="mp-actions"><button class="mp-main" onclick="monarchDungeonBattle.resume()">Вернуться в бой</button><button onclick="monarchDungeonParty.act(\'leave\')"'+disabled(busy)+'>Покинуть</button></div>':
 '<div class="mp-actions"><button class="mp-main" onclick="monarchDungeonParty.act(\'ready\',{value:'+(!me?.ready)+'})"'+disabled(busy||!can||!me)+'>'+(me?.ready?'Отменить готовность':'Я готов')+'</button><button onclick="monarchDungeonParty.act(\'leave\')"'+disabled(busy)+'>Выйти</button></div>'+
 (leader?'<button class="mp-main mp-full" onclick="monarchDungeonParty.act(\'start\')"'+disabled(busy||!can||!P.allReady)+'>Начать совместный бой</button>':'')+
 '<p class="mp-muted">'+(P.allReady?'Все готовы · ждём старта лидера.':run?.status==='won'?'Прохождение завершено. Можно собрать новую группу.':run?.status==='failed'?'Группа потерпела поражение.':'Ожидание готовности группы.')+'</p>')+
 statusText()+'</section>';
 }
 const groups=D.groups.map(g=>'<div class="mp-open"><div><b>'+E(g.leader)+'</b><small>'+E(g.count)+'/'+E(g.capacity)+' игроков</small></div><button onclick="monarchDungeonParty.act(\'join\',{pid:\''+E(g.pid)+'\'})"'+disabled(busy||!can)+'>Вступить</button></div>').join('');
 return '<section class="mp-panel">'+(invites?'<b>Приглашения в пати</b>'+invites:'')+'<div class="mp-title"><b>'+(D.gate?E(gateName(D.gate)):'Группы подземелий')+'</b></div>'+
 '<div class="mp-join"><input id="mp-code" aria-label="Код группы" placeholder="Код группы" maxlength="12" value="'+E(D.code)+'" autocomplete="off" oninput="monarchDungeonParty.code(this)"><button onclick="monarchDungeonParty.joinCode()"'+disabled(busy||!can)+'>Вступить</button></div>'+
 (D.gate?'<label class="mp-check"><input type="checkbox" '+(D.public?'checked':'')+' onchange="monarchDungeonParty.public(this.checked)"> Открытая группа</label><button class="mp-main mp-full" onclick="monarchDungeonParty.create()"'+disabled(busy||!can||!D.known)+'>Создать группу · '+D.count+' игрока</button><div class="mp-title mp-list-title"><b>Открытые группы</b><button onclick="monarchDungeonParty.refresh()"'+disabled(busy)+'>Обновить</button></div>'+(groups||'<p class="mp-muted">'+(D.loading?'Поиск…':'Нет свободных групп этого размера.')+'</p>'):'<p class="mp-muted">Выбери врата ниже или введи код приглашения.</p>')+
 (!can&&active()?'<p class="mp-muted">Сначала закончи текущий бой.</p>':'')+statusText()+'</section>';
}
async function request(op,data={}){
 const initData=auth();
 if(!initData)return {ok:false,err:'auth'};
 const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),12000);
 try{
 const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData,action:'dungeon_party',op,...data}),signal:ctrl.signal});
 const j=await r.json();return j&&typeof j==='object'?j:{ok:false,err:'network'};
 }catch(e){return {ok:false,err:'network'};}finally{clearTimeout(timer);}
}
function apply(j, isList=false){
 if(!j.ok){D.error=errors[j.err]||'Не удалось выполнить действие.';return false;}
 D.known=true;D.error='';
 if(Number.isFinite(j.now)&&j.now>0)D.serverOffset=j.now-Date.now()/1000;
 if(Number.isFinite(j.adAfter))D.adAfter=Math.max(D.adAfter,j.adAfter);
 let next=j.party||null;if(next&&next.pid===D.discardPid)next=null;
 if(D.party&&next&&D.party.pid===next.pid&&Nrev(D.party)>Nrev(next)){window.monarchDungeonBattle?.receive(D.party.run||null,j.receipts||[],j.now,D.party);return true;}
 const oldPid=D.party?.pid||'';D.party=next;
 if(oldPid!==(D.party?.pid||''))window.monarchPartyChatReset?.(D.party?.pid||'');
 if(Array.isArray(j.invites)){D.invites=j.invites;notifyInvite();}
 window.monarchDungeonBattle?.receive(D.party?.run||null,j.receipts||[],j.now,D.party);
 if(D.party){if(D.party.run?.status==='active')D.mode='party';D.count=D.party.capacity;D.gate=D.party.gate;D.groups=[];}
 else if(isList)D.groups=j.groups||[];
 else D.groups=[];
 return true;
}
async function refresh(){
 if(!auth()||!window.monarchCloud?.ready||window.__monarchCharSwitching||D.busy||D.loading)return;
 D.loading=true;
 // First discover any existing group, then list a specific gate on subsequent refreshes.
 const list=inView()&&D.known&&!D.party&&!!D.gate,gid=D.gate,n=D.count,previous=D.party?.capacity;
 const j=await request(list?'list':'status',list?{gate:gid,capacity:n}:{});
 D.loading=false;
 if(list&&(gid!==D.gate||n!==D.count)){refresh();return;}
 apply(j,list);
 if(previous!==D.party?.capacity)repaint();else draw();
 if(inView()&&!list&&!D.party&&D.gate&&j.ok)refresh();
}
async function act(op,data={}){
 if(D.busy||(!ready()&&!['leave','kick','public','invite','dismiss'].includes(op)))return false;
 if(op==='leave'&&live()&&!confirm('Покинуть совместный бой? Вернуться в этот рейд нельзя.'))return;
 if(op==='ready'&&data.value||op==='start')window.monarchCloudSyncNow?.();
 D.busy=true;D.error='';draw();
 const j=await request(op,data);D.busy=false;if(j.ok&&op==='leave')D.discardPid=D.party?.pid;else if(j.ok&&['join','create'].includes(op))D.discardPid=null;
 if(apply(j)){if(op==='join')D.code='';if(op==='invite')window.monarchV4Toast?.('Приглашение в пати отправлено');if(op==='advertise'){window.monarchV4Toast?.(j.advertised?'Объявление отправлено в «Поиск пати»':'Повтор через '+secondsLeft()+' с');window.monarchPartySearchRefresh?.();}repaint();refresh();return true;}
 else {draw();return false;}
}
window.monarchDungeonParty={
 isParty:()=>D.mode==='party',
 header,lobby,
 run:()=>D.party?.run||null, party:()=>D.party, request, apply,
 openChat(){if(!D.party)return;state.chatChannel='Пати';go('chat');window.monarchChatTab?.('party');},
 async advertise(){if(!D.party||D.busy||secondsLeft()>0)return; if(!D.party.public&&!confirm('Опубликовать код закрытой пати? Любой игрок, увидевший объявление, сможет вступить по коду.'))return;await act('advertise');if(D.error)window.monarchV4Toast?.(D.error);},
 async joinAd(pid){if(!/^[A-F0-9]{12}$/.test(pid)||D.busy)return false;if(!ready()){window.monarchV4Toast?.('Заверши текущий бой и дождись облачной синхронизации');return false;}if(D.party&&D.party.pid!==pid){window.monarchV4Toast?.('Сначала покинь текущую пати');return false;}if(D.party?.pid!==pid&&!await act('join',{pid})){window.monarchV4Toast?.(D.error||'Не удалось вступить');window.monarchPartySearchRefresh?.();return false;}D.mode='party';go('gates');repaint();return true;},
 async action(body){const j=await request('action',body);if(j.ok)apply(j);return j;},
 async invite(uid){if(!D.party){window.monarchV4Toast?.('Сначала создай пати во вкладке Врата');return;}await act('invite',{uid:String(uid)});if(D.error)window.monarchV4Toast?.(D.error);},
 chooseRift(){if(active()||D.party)return;const f=Math.max(1,Math.min(150,Math.floor(Number(state.towerFloor)||1)));D.gate='R-'+f;D.groups=[];D.error='';repaint();refresh();document.getElementById('monarch-dungeon-lobby')?.scrollIntoView({block:'start',behavior:'smooth'});},
 riftTile(){return '<button class="mp-rift" onclick="monarchDungeonParty.chooseRift()">Разрыв измерений · '+Math.max(1,Math.min(150,Math.floor(Number(state.towerFloor)||1)))+' <span>Собрать пати ›</span></button>';},
 
 setMode(mode){if(!['solo','party'].includes(mode)||mode==='party'&&active()&&!state.partyActive)return;D.mode=mode;repaint();if(mode==='party')refresh();},
 setCount(n){if(D.party||D.busy||D.loading||![2,3,4].includes(n))return;D.count=n;D.groups=[];D.error='';repaint();refresh();},
 chooseGate(id){const g=GATES.find(x=>x.id===id);if(!g||!monarchGateCanEnter(g)||active())return;if(D.party){document.getElementById('monarch-dungeon-lobby')?.scrollIntoView({block:'start',behavior:'smooth'});return;}D.gate=id;D.groups=[];D.error='';repaint();document.getElementById('monarch-dungeon-lobby')?.scrollIntoView({block:'start',behavior:'smooth'});refresh();},
 code(el){D.code=el.value.toUpperCase().replace(/[^A-F0-9]/g,'').slice(0,12);el.value=D.code;},
 public(v){D.public=!!v;}, refresh, act,
 create(){if(D.gate&&D.known)act('create',{gate:D.gate,capacity:D.count,public:D.public});},
 joinCode(){if(!/^[A-F0-9]{12}$/.test(D.code)){D.error=errors.party_code;draw();return;}act('join',{pid:D.code});},
 async copy(){if(!D.party)return;try{await navigator.clipboard.writeText(D.party.pid);window.monarchV4Toast?.('Код скопирован');}catch(e){window.monarchV4Toast?.('Код: '+D.party.pid);}}
};
let last=0;
setInterval(()=>{const ad=document.getElementById('mp-advertise');if(ad){ad.textContent=adLabel();ad.disabled=D.busy||!ready()||secondsLeft()>0;}const t=Date.now(),gap=live()||state?.partyActive?1500:inView()||D.party?5000:20000;if(t-last>=gap){last=t;refresh();}},1000);
window.addEventListener('monarch-cloud-initialized',()=>refresh());

})();
