/* MONARCH — account-wide referral codes, Telegram registration eligibility. */
(function(){
'use strict';
const API='https://d5d7m0qtrcmmboc59jkh.z7jmlavt.apigw.yandexcloud.net/api/me';
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const F=x=>Number(x||0).toLocaleString('ru-RU');
const errors={telegram_only:'Активировать код можно только с нового Telegram-аккаунта.',not_new:'Код доступен только новым игрокам, зарегистрированным через Telegram после обновления.',used:'На этом аккаунте уже активирован код.',invalid:'Код не найден или его нельзя использовать.',save:'Дождись сохранения персонажа в облаке.',referral_db:'Сервис временно недоступен. Попробуй ещё раз.'};
const reward=[['Ключи премиум-класса',10,5],['Кристаллы',150,75],['Камни Варса',30,15],['Свитки защиты от разрушения',5,2],['Свитки защиты заточки',5,2],['Свитки заточки навыка',10,5],['Золото',200000,100000],['Легендарное эхо',5,2]];
let data=null,owner='',loading=false,activating=false,message='',draft='';
const who=()=>window.monarchCloud?.ready?String(monarchCloud.uid??''):'';
function sync(){const u=who();if(u!==owner){owner=u;data=null;message='';draft='';}return u;}
function redraw(){if(typeof page!=='undefined'&&page==='referral')render();}
async function request(action,extra={}){
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),15000);
 try{
  const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:window.Telegram?.WebApp?.initData||'',action,...extra}),signal:ac.signal});
  return await r.json();
 }finally{clearTimeout(timer);}
}
async function load(more=false,preserve=false){
 const u=sync();if(loading||activating||more&&!data?.next)return;
 if(!u){message='Войди в аккаунт и дождись облачной синхронизации.';redraw();return;}
 loading=true;if(!preserve)message='';redraw();
 try{
  const j=await request('referral_info',{cursor:more?data.next:''});
  if(u!==sync())return;
  if(!j.ok){message=errors[j.err]||'Не удалось загрузить реферальную систему.';return;}
  data={...j,invites:[...(more?data.invites:[]),...(Array.isArray(j.invites)?j.invites:[])]};
 }catch(e){if(u===sync())message='Нет соединения с сервером.';}
 finally{loading=false;redraw();}
}
window.monarchReferralOpen=()=>{sync();go('referral');load();};
window.monarchReferralRefresh=()=>load();
window.monarchReferralMore=()=>load(true);
window.monarchReferralDraft=v=>{draft=String(v).slice(0,20);};
window.monarchReferralActivate=async()=>{
 const u=sync();if(!u||!data?.eligible||activating||loading)return;
 const code=draft.trim().toUpperCase();
 if(!/^R[1-9][0-9]{0,18}$/.test(code)){message='Введи действительный код приглашения.';redraw();return;}
 if(!confirm('Активировать код '+code+'? Заменить код больше нельзя.'))return;
 activating=true;message='';redraw();
 try{
  const j=await request('referral_activate',{code});
  if(u!==sync())return;
  if(!j.ok){message=errors[j.err]||'Не удалось активировать код.';return;}
  data.eligible=false;data.used=true;draft='';message='Код активирован! Награда отправлена в игровую почту.';
  window.monarchWeeklyRewards?.refresh(true);
 }catch(e){if(u===sync())message='Нет соединения с сервером. Обнови страницу, чтобы проверить статус.';}
 finally{activating=false;redraw();}
};
window.monarchReferralCopy=async()=>{
 if(!data?.code)return;
 try{await navigator.clipboard.writeText(data.code);}
 catch(e){const input=document.getElementById('mr-ref-code');input?.select();try{if(!document.execCommand('copy'))throw Error();}catch(e){window.monarchV4Toast?.('Выдели и скопируй код вручную.');return;}}
 window.monarchV4Toast?.('Код скопирован');
};
function screen(){
 sync();
 const d=data;
 const rows=(d?.invites||[]).map(a=>'<div class="mr-ref-person"><div><b>'+E(a.name)+'</b><small>'+F(a.level)+' ур. · '+(a.rewarded?'Награда начислена':'До награды: '+F(Math.max(0,30-Number(a.level)))+' ур.')+'</small></div><div class="mr-ref-track"><i style="width:'+Math.min(100,Math.max(0,Number(a.level)*100/30||0))+'%"></i></div></div>').join('');
 return '<div class="v4-page mr-ref"><section class="v4-box"><div class="mr-ref-head"><h2>Реферальная система</h2><button onclick="monarchReferralRefresh()" '+(loading||activating?'disabled':'')+'>↻</button></div><p class="v4-muted">Пригласи нового игрока. Он получит награду за активацию кода, ты — когда он достигнет 30 уровня.</p>'+
 (d?'<label for="mr-ref-code">Твой реферальный код</label><div class="mr-ref-input"><input id="mr-ref-code" readonly value="'+E(d.code)+'"><button class="v4-btn-gold" onclick="monarchReferralCopy()">Копировать</button></div>':'')+
 (loading&&!d?'<p>Загрузка…</p>':'')+'</section>'+
 (d?'<section class="v4-box"><h3>Активировать код</h3>'+(d.eligible?'<div class="mr-ref-input"><input aria-label="Реферальный код приглашения" placeholder="Введи код" maxlength="20" value="'+E(draft)+'" oninput="monarchReferralDraft(this.value)" '+(activating?'disabled':'')+'><button class="v4-btn-gold" onclick="monarchReferralActivate()" '+(activating||loading?'disabled':'')+'>Активировать</button></div><p class="v4-muted">Один код на аккаунт. Изменить его нельзя.</p>':'<p class="v4-muted">'+(d.used?'На аккаунте уже активирован код.':'Активация доступна только новым Telegram-аккаунтам после обновления.')+'</p>')+'</section>':'')+
 (message?'<section class="v4-box" role="status">'+E(message)+'</section>':'')+
 '<section class="v4-box"><h3>Приглашённые'+(d?' · '+F(d.count):'')+'</h3>'+(rows||'<p class="v4-muted">'+(d?'Пока нет приглашённых игроков.':'Загрузи список приглашённых.')+'</p>')+(d?.next?'<button onclick="monarchReferralMore()" '+(loading?'disabled':'')+'>Показать ещё</button>':'')+'</section>'+
 '<section class="v4-box"><h3>Награды</h3><div class="mr-ref-rewards"><b>Предмет</b><b>Тебе<br>30 ур.</b><b>Новичку</b>'+reward.map(([n,a,b])=>'<span>'+E(n)+'</span><strong>'+F(a)+'</strong><strong>'+F(b)+'</strong>').join('')+'</div></section></div>';
}
window.monarchV4Register?.('referral',screen);
})();
