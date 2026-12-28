(function () {
  'use strict';

  const artPath = 'img/telekinesis/';
  const heroPath = artPath + 'hero.webp';
  const holyHeroPath = artPath + 'hero-holy.webp';
  const blades = [
    {
      name: 'Абсолюцио',
      type: 'holy',
      color: '#ffffff',
      hilt: [130, 110],
      tip: [948, 1414],
      outline: [[86,84],[161,81],[194,171],[306,358],[351,367],[421,499],[379,590],[454,677],[550,832],[660,971],[770,1080],[851,1230],[970,1429],[899,1427],[806,1340],[700,1177],[627,1085],[534,961],[471,870],[410,760],[362,677],[299,635],[256,570],[217,532],[153,471],[167,414],[224,385],[140,239],[72,291]]
    },
    {
      name: 'Анафема',
      type: 'shadow',
      color: '#ff3448',
      hilt: [898, 110],
      tip: [76, 1416],
      outline: [[862,84],[944,85],[955,269],[918,278],[889,240],[807,404],[869,425],[864,516],[820,580],[739,636],[685,692],[607,783],[548,879],[475,971],[398,1055],[309,1163],[198,1305],[71,1435],[51,1423],[131,1316],[204,1185],[297,1075],[355,963],[417,871],[466,800],[528,713],[586,604],[631,532],[594,479],[606,411],[694,376],[765,235]]
    }
  ];
  const fingerShapes = [
    {root:[916,207], tip:[946,184], angle:22, poly:[[907,206],[918,191],[936,176],[948,174],[953,184],[945,197],[925,212],[915,215]]},
    {root:[939,224], tip:[973,204], angle:18, poly:[[932,221],[941,206],[969,197],[977,200],[978,211],[966,221],[939,232]]},
    {root:[948,237], tip:[982,240], angle:15, poly:[[944,230],[971,230],[984,231],[989,238],[985,245],[961,247],[945,249]]},
    {root:[940,255], tip:[970,272], angle:-12, poly:[[938,246],[953,249],[976,262],[978,274],[969,279],[945,267],[937,262]]},
    {root:[894,267], tip:[920,271], angle:-14, poly:[[888,259],[908,262],[922,262],[925,272],[923,280],[903,281],[888,277]]}
  ];

  const holyFingerShapes = [
    {root:[899,224], tip:[945,182], angle:22, poly:[[892,221],[907,198],[920,191],[936,181],[944,178],[948,183],[946,191],[924,208],[914,225],[904,228]]},
    {root:[922,228], tip:[971,204], angle:18, poly:[[913,225],[929,213],[944,204],[968,199],[975,202],[975,208],[965,213],[945,220],[927,233],[919,235]]},
    {root:[928,240], tip:[981,240], angle:15, poly:[[925,235],[944,230],[958,231],[978,234],[983,238],[982,244],[976,246],[958,244],[944,244],[927,249]]},
    {root:[931,258], tip:[971,271], angle:-12, poly:[[930,250],[945,254],[960,261],[972,268],[973,273],[968,275],[954,269],[943,265],[929,264]]},
    {root:[878,267], tip:[920,272], angle:-14, poly:[[874,259],[891,260],[906,263],[921,265],[925,271],[923,277],[912,279],[891,278],[877,275]]}
  ];

  const view = () => document.getElementById('view');
  const currentPage = () => typeof monarchCurPage === 'function' ? monarchCurPage() : page;
  const radians = degrees => degrees * Math.PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => (1 - Math.cos(Math.PI * clamp(v))) / 2;
  const image = src => Object.assign(new Image(), {src});
  const hero = image(heroPath);
  const holyHero = image(holyHeroPath);
  const heroForms = [
    {image: holyHero, path: holyHeroPath, fingers: holyFingerShapes, icon: artPath + 'stance-holy.webp'},
    {image: hero, path: heroPath, fingers: fingerShapes, icon: artPath + 'stance-dark.webp'}
  ];
  const swordArt = image(artPath + 'weapons.webp');
  const canv = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h});
  let assets, trial = null, frame = 0, entering = false, boundStage = null, foreground, background;

  function polygon(ctx, points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
  }

  // Isolate the pixels of the approved blades instead of redrawing their shape.
  function isolateBlades() {
    const w = swordArt.naturalWidth, h = swordArt.naturalHeight;
    const ring = canv(w, h);
    const ringContext = ring.getContext('2d');
    ringContext.drawImage(swordArt, 0, 0);
    ringContext.globalCompositeOperation = 'destination-out';
    blades.forEach(({outline}) => {
      polygon(ringContext, outline);
      ringContext.fill();
    });

    blades.forEach((blade, i) => {
      const surface = canv(w, h);
      const c = surface.getContext('2d');
      c.save();
      polygon(c, blade.outline);
      c.clip();
      c.drawImage(swordArt, 0, 0);
      if (i === 0) {
        // The front blade occludes a short section of the silver blade in the source.
        // Fill only the crossing from a neighboring section of that same silver edge.
        polygon(c, [[480,827],[548,780],[567,838],[521,911],[470,876]]);
        c.clip();
        c.clearRect(450, 760, 140, 180);
        c.drawImage(swordArt, 405, 708, 117, 153, 462, 789, 117, 153);
      }
      c.restore();
      blade.sprite = surface;
      blade.angle = Math.atan2(blade.tip[1] - blade.hilt[1], blade.tip[0] - blade.hilt[0]);
    });
    return {ring, idle: swordArt};
  }

  function buildAssets() {
    if (assets || !heroForms.every(form => form.image.naturalWidth) || !swordArt.naturalWidth) return assets;
    const fingerBases = heroForms.map(form => {
      const base = canv(form.image.naturalWidth, form.image.naturalHeight);
      const c = base.getContext('2d');
      c.drawImage(form.image, 0, 0);
      c.globalCompositeOperation = 'destination-out';
      for (const f of form.fingers) {
        polygon(c, f.poly);
        c.fill();
      }
      return base.toDataURL();
    });
    assets = {fingerBases, ...isolateBlades()};
    return assets;
  }


  const impacts=Array.from({length:11},(_,i)=>image(artPath+'fx-'+(i+1)+'.webp'));
  const active=()=>arbiterActive()&&(state.gateActive||state.towerBattleActive||state.farmBattleActive);
  const stance=()=>arbiterForm()==='dark'?1:0;
  const sync=()=>{state.skillLoadout=monarchFormLoadout(ARB_CN,arbiterForm(),ARB_FORMS[arbiterForm()].skills);};
  const ultReady=()=>state.level>=29&&arbiterStack()===5&&monarchCdLeft('__ult')===0&&state.mp>=ULTIMATE_MANA_COST;
  const typeName=n=>n===ARB_ULT?'святой + тёмный':arbiterElement(n)==='holy'?'святой':'тёмный';
  const skillIndex=n=>arbiterIndex(n)%5;
  const pct=n=>Math.round((n===ARB_ULT?arbiterCoeff(n):arbiterBurst(n)?arbiterCoeff(n)/(1+ARB_BURST_POWER*arbiterStack()):arbiterCoeff(n))*100);
  const stackLabel=n=>arbiterBurst(n)?(arbiterStack()<(n===ARB_ULT?5:3)?'Взрыв '+arbiterStack()+'/'+(n===ARB_ULT?5:3):'Взрыв '+arbiterStack()+' → 0'):arbiterStack()===5?'5/5 · макс.':'+'+Math.min(5-arbiterStack(),arbiterGain(n))+' ст.';
  const desc=n=>n===ARB_ULT?'Два клинка одновременно рассекают цель: святой и тёмный урон, оба гарантированно критические. Требует 5 резонанса и расходует все заряды.':ARB_DESCRIPTIONS[arbiterIndex(n)]||'Обычная атака активным клинком. Восстанавливает ману по штатным правилам.';
  function detail(n){
    const i=arbiterIndex(n),d=arbiterSkill(n),isUlt=n===ARB_ULT;
    return desc(n)+' '+pct(n)+'% от расчётной атаки · '+typeName(n)+' урон. '+(isUlt?'Откат 7 ходов. '+ULTIMATE_MANA_COST+' MP.':arbiterBurst(n)?'Нужно 3–5 зарядов: +45% базового урона за каждый; при 5 — гарантированный крит. '+ARB_CD[i%5]+' х. · '+monarchActionManaCost(d,i<5?'base':'dark')+' MP.':(i<0?'':ARB_CD[i%5]+' х. · '+monarchActionManaCost(d,i<5?'base':'dark')+' MP. ')+'Даёт '+(i<0?1:ARB_GAIN[i%5])+' резонанс, +1 при смене стихии относительно последнего попадания.')+(isUlt?' Открывается на 29 уровне.':i>=0?' Открывается на '+ARB_LV[i%5]+' уровне.':'');
  }
  window.arbiterSkillDescription=detail;
  window.MONARCH_SKILL_TAG=window.MONARCH_SKILL_TAG||{};
  for(const d of ARB_ALL){const i=arbiterIndex(d[0]);MONARCH_SKILL_TAG[d[0]]=arbiterBurst(d[0])?'Взрыв 3–5 · +45%/стак': '+'+ARB_GAIN[i%5]+' ст. · +1 за смену стихии';}
  MONARCH_SKILL_TAG[ARB_ULT]='Взрыв 5 · два крита';
  const oldRole=window.monarchSkillRole;
  window.monarchSkillRole=function(n,c){if((c||state.className)!==ARB_CN||!arbiterSkill(n))return oldRole.apply(this,arguments);return {txt:MONARCH_SKILL_TAG[n],cls:arbiterBurst(n)?'r-burst':'r-dmg',ready:arbiterBurst(n)&&arbiterStack()>=3,tip:detail(n)};};
  const oldMech=window.monarchMechHTML;
  window.monarchMechHTML=function(c){if((c||state.className)!==ARB_CN)return oldMech.apply(this,arguments);return '<div class="mech-rules arb-mech"><b>Резонанс клинков · '+arbiterStack()+'/5</b><p>Обе стойки доступны с 1 уровня. Переключение бесплатно и не тратит ход. Попадания накапливают заряды; смена стихии после последнего попадания даёт дополнительный заряд. Промахи не дают и не расходуют заряды. После взрыва цепь набора резонанса начинается заново.</p><p>Пятые навыки обеих стоек расходуют 3–5 зарядов. Ульта требует 5. Откаты навыков каждой стойки независимы.</p>'+Object.entries(ARB_FORMS).map(([k,f])=>'<h3>'+f.name+' · '+(k==='base'?'святой':'тёмный')+' урон</h3>'+f.skills.map(d=>'<div class="arb-mech-skill"><img src="'+artPath+'skill-'+(arbiterIndex(d[0])+1)+'.webp" alt=""><div><b>'+d[0]+'</b><p>'+detail(d[0])+'</p></div></div>').join('')).join('')+'<h3>Ультимейт</h3><div class="arb-mech-skill"><img src="'+artPath+'skill-11.webp" alt=""><div><b>'+ARB_ULT+'</b><p>'+detail(ARB_ULT)+'</p></div></div><b>Полный автобой</b><p>Смена стихии для дополнительного резонанса, приоритет ультимейта при 5 зарядах. Пока ультимейт далеко на откате, использует взрыв стойки при 5 зарядах. Если ультимейт скоро готов, сохраняет заряды и ману. При нехватке маны использует обычную атаку. При отключённой автоматической смене остаётся в выбранной стойке.</p></div>';};
  const oldPrep=window.monarchFormSkillsHTML;
  window.monarchFormSkillsHTML=function(){const html=oldPrep.apply(this,arguments);if(!arbiterActive()||!html)return html;const box=document.createElement('div');box.innerHTML=html;box.querySelectorAll('.prep-order').forEach(x=>x.remove());box.querySelectorAll('.prep-skill').forEach(b=>{const n=b.querySelector('b')?.textContent?.trim();if(!arbiterSkill(n))return;b.removeAttribute('onclick');b.title=detail(n);const sm=b.querySelector('small');if(sm)sm.textContent=monarchActionManaCost(arbiterSkill(n),arbiterIndex(n)<5?'base':'dark')+' MP · '+pct(n)+'% · '+ARB_CD[skillIndex(n)]+' х.';const p=document.createElement('span');p.className='arb-prep-desc';p.textContent=desc(n)+(arbiterBurst(n)?' Требует 3–5 стаков, +45% за стак.':'');b.append(p);});return box.innerHTML||html;};

  window.monarchSkillProgression[ARB_CN]=Object.fromEntries(Object.entries(ARB_FORMS).map(([k,f])=>[k,{start:1,ult:29,skills:f.skills.map((d,i)=>[d[0],ARB_LV[i]])}]));
  window.SKILL_IMG_FORM[ARB_CN]={key:arbiterForm,...Object.fromEntries(Object.entries(ARB_FORMS).map(([k,f])=>[k,Object.fromEntries([...f.skills.map(d=>[d[0],artPath+'skill-'+(arbiterIndex(d[0])+1)+'.webp']),[ARB_ULT,artPath+'skill-11.webp']])]))};
  const oldLoad=window.monarchFormLoadout;
  window.monarchFormLoadout=function(c,f,skills){if(c!==ARB_CN)return oldLoad.apply(this,arguments);return ARB_FORMS[f==='dark'?'dark':'base'].skills.filter((d,i)=>state.level>=ARB_LV[i]).map(d=>d[0]);};
  monarchHook('monarchSkillIcon',p=>function(n,size){const i=n===ARB_ULT?10:arbiterIndex(n);if(i<0||!arbiterActive())return p.apply(this,arguments);const z=(size||22)+8;return '<img class="sk-ico sk-img" src="'+artPath+'skill-'+(i+1)+'.webp" width="'+z+'" height="'+z+'" alt="">';});
  function changeStance(next,paint=true){if(!arbiterActive()||next!==0&&next!==1)return;state.arbiterForm=next?'dark':'base';sync();if(paint){save();render();}}
  window.arbiterChangeStance=changeStance;
  function valid(n){if(n==='__ult'||n===ARB_ULT)return ultReady();if(!arbiterSkill(n))return true;return ARB_FORMS[arbiterForm()].skills.some(d=>d[0]===n)&&state.level>=ARB_LV[arbiterIndex(n)%5]&&(!arbiterBurst(n)||arbiterStack()>=ARB_BURST_MIN);}
  for(const name of ['useSkill','towerUseSkill','monarchFarmSkill','useUltimate','towerPlayerStrike','monarchFarmStrike']){
    const old=window[name];if(typeof old!=='function')continue;
    window[name]=function(...a){const n=name==='useUltimate'?ARB_ULT:name.endsWith('Strike')?a[1]:a[0];if(active()&&!valid(n)){if(name==='useSkill'&&a[1]&&n==='__ult')return playerAttack();if(arbiterBurst(n)){log('Недостаточно резонанса или навык не готов: '+n);render();}return;}return old.apply(this,a);};
  }
  const oldAuto=window.monarchAutoPick;
  window.monarchAutoPick=function(){
    if(!active())return oldAuto.apply(this,arguments);
    if(state.hp/state.maxHp<.25&&monarchCdLeft('__shield')===0&&!state.shieldUp)return '__shield';
    if(state.autoUlt!==false&&ultReady())return '__ult';
    const st=arbiterStack(),canUlt=state.autoUlt!==false&&state.level>=29&&state.maxMp>=ULTIMATE_MANA_COST,ultCd=monarchCdLeft('__ult');
    const reserve=canUlt&&ultCd<=2?ULTIMATE_MANA_COST:0;
    const available=(d,k)=>state.level>=ARB_LV[arbiterIndex(d[0])%5]&&monarchCdLeft(d[0])===0&&state.mp>=monarchActionManaCost(d,k)+reserve;
    const keys=state.autoForms===false?[arbiterForm()]:[arbiterForm(),arbiterForm()==='dark'?'base':'dark'];
    if(st===5&&(!canUlt||ultCd>=3)){
      const k=keys.find(k=>available(ARB_FORMS[k].skills[4],k));
      if(k){changeStance(k==='dark'?1:0,false);return ARB_FORMS[k].skills[4][0];}
    }
    const pool=keys.flatMap(k=>ARB_FORMS[k].skills.slice(0,4).filter(d=>available(d,k)).map(d=>({d,k,g:Math.min(5-st,ARB_GAIN[arbiterIndex(d[0])%5]+(state.arbiterLast&&state.arbiterLast!==ARB_FORMS[k].element?1:0))})));
    if(pool.length){
      pool.sort((a,b)=>b.g-a.g||b.d[2]-a.d[2]);
      const {d,k}=pool[0];changeStance(k==='dark'?1:0,false);return d[0];
    }
    if(state.autoForms!==false&&st<5&&state.arbiterLast===ARB_FORMS[arbiterForm()].element)changeStance(1-stance(),false);
    return null;
  };
  for(const name of ['startGate','towerStart','monarchFarmStart']){
    if(window.__monarchHooks?.[name]?.chain)monarchHook(name,p=>function(...a){if(arbiterActive()&&!active())arbiterReset();return p.apply(this,a);});
  }
  const lite=()=>typeof monarchLiteGraphics==='function'&&monarchLiteGraphics();
  function stopVisual(stage){
    if(frame){cancelAnimationFrame(frame);frame=0;}
    if(trial)trial.action=null;
    if(background)background.remove();if(foreground)foreground.remove();
    background=foreground=null;boundStage=null;
    if(stage){stage.querySelectorAll(':scope > .tk-fx').forEach(n=>n.remove());stage.classList.remove('tk-weapons-away');
      const sprite=stage.querySelector('img.tk-hero');if(sprite&&sprite.getAttribute('src')!==heroPath)sprite.src=heroPath;
    }
  }
  window.arbiterVisualHit=function(label){
    if(!active())return;
    if(lite()){stopVisual(view()?.querySelector('.tk-stage'));return;}
    if(!trial)trial={stance:stance(),action:null};
    const ult=label===ARB_ULT,i=arbiterIndex(label),side=stance();
    // Fit the animation into the native turn interval, with time for the cut to remain readable.
    const total=Math.min(ult?1300:1120,Math.floor(monarchTurnMs()*(ult?.96:.92)));
    const pace=total/1120;
    trial.stance=side;
    trial.action={start:performance.now(),arms:ult?[0,1]:[side],fx:ult?10:i>=0?i:side*5,vanishAt:120*pace,hitAt:290*pace,appearBefore:100*pace,visibleFor:300*pace,end:total,hold:200*pace,target:enemyPoint(view()?.querySelector('.battle-stage'))};
    schedule();
  };
  // The actual weapon art is a persistent DOM layer, independent of canvas.
  function mountIdle(stage) {
    if (!stage) return;
    stage.classList.add('tk-stage');
    let node=stage.querySelector(':scope > .tk-idle-weapons');
    if (!node) {
      node=document.createElement('img');
      node.className='tk-idle-weapons';
      node.alt='';node.setAttribute('aria-hidden','true');
      node.src=artPath+'weapons.webp';
      stage.prepend(node);
    }
    return node;
  }
  // Fresh battle markup already has the swords, even before the next animation frame.
  monarchViewPart(root=>{
    if(active())mountIdle(root.querySelector('.battle-stage'));
  });
  function decorate(){
    if(!active()){if(trial){arbiterReset();trial=null;}boundStage=null;return;}
    if(!trial)trial={stance:stance(),action:null};
    trial.stance=stance();
    const root=view(),stage=root?.querySelector('.battle-stage'),sprite=stage?.querySelector('.battle-side:not(.enemy) img.battle-class-sprite'),screen=stage?.closest('.battle-screen');
    if(!sprite||!screen)return;
    mountIdle(stage);sprite.classList.add('tk-hero');sprite.alt=ARB_CN;
    if(lite())stopVisual(stage);
    const source=lite()?heroPath:trial.action&&assets?assets.fingerBases[trial.stance]:heroForms[trial.stance].path;
    if(sprite.getAttribute('src')!==source)sprite.src=source;
    if(!screen.querySelector('.tk-controls')){
      const row=document.createElement('div');row.className='tk-controls';
      for(let i=0;i<2;i++){const b=document.createElement('button');b.type='button';b.className='battle-control tk-stance';b.dataset.tkColor=String(i);b.setAttribute('aria-pressed',String(i===stance()));b.innerHTML='<img src="'+heroForms[i].icon+'" alt=""><span>'+blades[i].name+'</span>';b.addEventListener('click',()=>changeStance(i));row.append(b);}
      const counter=document.createElement('span');counter.className='tk-stacks';counter.textContent='Резонанс '+arbiterStack()+'/5';counter.classList.toggle('ready',arbiterStack()===5);row.append(counter);const info=document.createElement('button');info.type='button';info.className='tk-info';info.textContent='Механика';info.addEventListener('click',()=>monarchMechOpen(ARB_CN));row.append(info);stage.insertAdjacentElement('afterend',row);
    }
    const setLabel=(b,n)=>{
      const isUlt=n===ARB_ULT,i=arbiterIndex(n),burst=arbiterBurst(n),need=isUlt?5:ARB_BURST_MIN;
      b.dataset.arbStacks=stackLabel(n);
      b.classList.toggle('arb-burst',burst);
      b.classList.toggle('arb-ready',burst&&arbiterStack()>=need);
      b.title=detail(n)+' · '+stackLabel(n);
      b.setAttribute('aria-label',(i<0&&!isUlt?'Атака':n)+'. '+b.title);
      if(burst&&arbiterStack()<need)b.disabled=true;
      if(isUlt&&!ultReady())b.disabled=true;
      if(i>=0||isUlt){const g=b.querySelector('.glyph');if(g)g.innerHTML='<img class="sk-ico sk-img" src="'+artPath+'skill-'+(isUlt?11:i+1)+'.webp" alt="">';}
      const sm=b.querySelector('small');if(sm&&i>=0&&!b.disabled)sm.textContent=monarchActionManaCost(arbiterSkill(n))+' MP · '+Math.round(arbiterCoeff(n)*100)+'%';
    };
    screen.querySelectorAll('button.battle-control').forEach(b=>{const call=b.getAttribute('onclick')||'',m=call.match(/(?:useSkill|towerUseSkill|monarchFarmSkill)\('([^']+)'/);if(m&&arbiterSkill(m[1]))setLabel(b,m[1]);else if(b.classList.contains('battle-ultimate'))setLabel(b,ARB_ULT);else if(b.classList.contains('attack'))setLabel(b,'Атака');});
    schedule();
  }
  function attachLayers(stage) {
    if (stage === boundStage && background?.parentNode === stage && foreground?.parentNode === stage) return;
    stage.querySelectorAll(':scope > .tk-fx').forEach(n=>n.remove());
    boundStage = stage;
    background = document.createElement('canvas');
    foreground = document.createElement('canvas');
    background.className = 'tk-fx tk-fx-back';
    foreground.className = 'tk-fx tk-fx-front';
    background.setAttribute('aria-hidden', 'true');
    foreground.setAttribute('aria-hidden', 'true');
    stage.prepend(background);
    stage.append(foreground);
  }

  function surface(canvas, w, h) {
    const ratio = Math.min(2, devicePixelRatio || 1);
    const cw = Math.round(w * ratio), ch = Math.round(h * ratio);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const c = canvas.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    return c;
  }

  function innerImage(node, stage) {
    const box = node.getBoundingClientRect();
    const base = stage.getBoundingClientRect();
    const ratio = node.naturalWidth && node.naturalHeight ? node.naturalWidth / node.naturalHeight : box.width / box.height;
    const w = Math.min(box.width, box.height * ratio);
    const h = Math.min(box.height, box.width / ratio);
    return {x: box.left - base.left - stage.clientLeft + (box.width - w) / 2, y: box.top - base.top - stage.clientTop + box.height - h, w, h};
  }

  function enemyPoint(stage) {
    const enemy = stage?.querySelector('.battle-side.enemy .battle-figure');
    const shape = enemy?.querySelector('img.battle-enemy-art,.battle-enemy-sprite,img') || enemy;
    if (!shape) return null;
    const box = innerImage(shape, stage);
    if (!box.w || !box.h) return null;
    return {x: box.x + box.w * .49, y: box.y + box.h * .47,h:box.h};
  }

  function drawHand(ctx, rect, action, age) {
    const form = heroForms[trial.stance];
    const handImage = form.image;
    const bend = action
      ? age < action.vanishAt ? ease(age / action.vanishAt) : 1 - ease((age - action.vanishAt) / (action.hitAt - action.vanishAt + 54))
      : 0;
    for (const [i, f] of form.fingers.entries()) {
      const [x, y] = f.root;
      const theta = radians(f.angle * bend * (i % 2 ? .9 : 1));
      ctx.save();
      ctx.translate(rect.x, rect.y);
      ctx.scale(rect.w / handImage.naturalWidth, rect.h / handImage.naturalHeight);
      ctx.translate(x, y);
      ctx.rotate(theta);
      ctx.translate(-x, -y);
      if (action) {
        ctx.save();
        polygon(ctx, f.poly);
        ctx.clip();
        ctx.drawImage(handImage, 0, 0);
        ctx.restore();
      }
      ctx.restore();
      const xx = f.tip[0] - x;
      const yy = f.tip[1] - y;
      const point = [rect.x + (x + xx * Math.cos(theta) - yy * Math.sin(theta)) * rect.w / handImage.naturalWidth,
        rect.y + (y + yy * Math.cos(theta) + xx * Math.sin(theta)) * rect.h / handImage.naturalHeight];
      const color = blades[action?.arms[i % action.arms.length] ?? trial.stance].color;
      const amount = action ? Math.max(.3, bend) : .25;
      const glow = Math.max(3, rect.h * .034) * (.55 + amount * .45);
      ctx.save();
      ctx.globalAlpha = action ? .42 + .48 * amount : .6;
      const gradient = ctx.createRadialGradient(...point, 0, ...point, glow);
      gradient.addColorStop(0, '#fff');
      gradient.addColorStop(.24, color);
      gradient.addColorStop(1, 'transparent');
      ctx.fillStyle = gradient;
      ctx.fillRect(point[0] - glow, point[1] - glow, glow * 2, glow * 2);
      ctx.restore();
    }
  }

  function bladeAt(ctx, blade, point, rotation, scale) {
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.drawImage(blade.sprite, -blade.tip[0], -blade.tip[1]);
    ctx.restore();
  }

  function cutPose(blade, target, time, before, after, scale, angle, side) {
    const lead = clamp(1 + time / before);
    const exit = clamp(time / after);
    const swing = time < 0 ? -.67 * (1 - lead ** 2.45) : .81 * (1 - (1 - exit) ** 2.7);
    const sway = time < 0 ? -(1 - lead ** 2) * 23 : (1 - (1 - exit) ** 2) * 34;
    const theta = angle + swing * side;
    const length = Math.hypot(blade.tip[0] - blade.hilt[0], blade.tip[1] - blade.hilt[1]) * scale;
    const cx = target.x - Math.sin(angle) * sway * side;
    const cy = target.y + Math.cos(angle) * sway * side;
    return {
      theta, length,
      tip: {x: cx + Math.cos(theta) * length * .53, y: cy + Math.sin(theta) * length * .53},
      at: distance => ({x: cx + Math.cos(theta) * length * distance, y: cy + Math.sin(theta) * length * distance})
    };
  }

  function sweep(ctx, blade, target, time, action, scale, angle, side) {
    const before = action.appearBefore, after = action.visibleFor;
    const opacity = time < 0 ? ease(1 + time / before) : 1 - ease((time / after - .42) / .58);
    const pose = t => cutPose(blade, target, t, before, after, scale, angle, side);
    const current = pose(time);
    ctx.save();
    ctx.globalAlpha = opacity;
    bladeAt(ctx, blade, current.tip, current.theta - blade.angle, scale);
    ctx.restore();
  }

  function draw(now) {
    frame = 0;
    if(lite()){stopVisual(view()?.querySelector('.tk-stage'));return;}
    if (!active()) {
      trial = null;
      boundStage = null;
      return;
    }
    const stage = view()?.querySelector('.tk-stage');
    const sprite = stage?.querySelector('img.tk-hero');
    if (!sprite || !stage.clientWidth || !stage.clientHeight) return;
    mountIdle(stage);
    stage.classList.remove('tk-weapons-away');
    // Never hide the pair until a valid attack frame has actually been painted.
    try {
      if (!buildAssets()) {if(trial?.action&&now-trial.action.start>=trial.action.end)trial.action=null;return;}
    } catch(e) {console.warn('MONARCH Arbiter assets:',e);return;}
    try {
    attachLayers(stage);
    const back = surface(background, stage.clientWidth, stage.clientHeight);
    const front = surface(foreground, stage.clientWidth, stage.clientHeight);
    const rect = innerImage(sprite, stage);
    const idleScale = Math.min(
      stage.clientHeight * .84 / swordArt.naturalHeight,
      stage.clientWidth * .54 / swordArt.naturalWidth
    );
    const attackScale = Math.min(rect.h * .85 / swordArt.naturalHeight, stage.clientWidth * .39 / swordArt.naturalWidth);
    const circle = {
      x: (stage.clientWidth - swordArt.naturalWidth * idleScale) / 2,
      y: (stage.clientHeight - swordArt.naturalHeight * idleScale) / 2
    };
    const action = trial?.action;
    const age = action ? Math.max(0, now - action.start) : 0;
    const frameSource = action ? assets.fingerBases[trial.stance] : heroForms[trial.stance].path;
    if (sprite.getAttribute('src') !== frameSource) sprite.src = frameSource;
    const away = action && age >= action.vanishAt && age < action.end;
    if (away && (action.target ??= enemyPoint(stage))) {
      back.drawImage(assets.ring, circle.x, circle.y, swordArt.naturalWidth * idleScale, swordArt.naturalHeight * idleScale);
      action.target ??= enemyPoint(stage);
      const target = action.target;
      for (const [i, blade] of blades.entries()) {
        if (!action.arms.includes(i)) {
          const home = {x: circle.x + blade.tip[0] * idleScale, y: circle.y + blade.tip[1] * idleScale};
          bladeAt(back, blade, home, 0, idleScale);
          continue;
        }
        // Both swords have a blank interval and materialize only at the contact point.
        if (!target) continue;
        const sinceCut = age - action.hitAt;
        const angle = radians(action.arms.length===2?(i===0?53:-54):[ -45,15,-25,85,0,45,-15,-45,25,0 ][action.fx]);
        const side = i === 0 ? 1 : -1;
        if (sinceCut >= -action.appearBefore && sinceCut < action.visibleFor) {
          sweep(front, blade, target, sinceCut, action, attackScale * 1.13, angle, side);
        }
      }
      const effect=impacts[action.fx], since=age-action.hitAt;
      if(target&&effect.naturalWidth&&since>=0&&since<action.end-action.hitAt){
        const scale=Math.min(stage.clientWidth*.85/effect.naturalWidth,(target.h||rect.h)*1.18/Math.max(effect.naturalWidth,effect.naturalHeight));
        const w=effect.naturalWidth*scale,h=effect.naturalHeight*scale;
        front.save();front.globalAlpha=1-ease((since-action.hold)/Math.max(1,action.end-action.hitAt-action.hold));front.drawImage(effect,Math.max(0,Math.min(stage.clientWidth-w,target.x-w/2)),Math.max(0,Math.min(stage.clientHeight-h,target.y-h/2)),w,h);front.restore();
      }
    }
    drawHand(front, rect, action, age);
    if (away && action.target) stage.classList.add('tk-weapons-away');
    if (action && age >= action.end && active() && trial.action === action) {
      trial.action = null;
      sprite.src=heroForms[trial.stance].path; schedule();
    }
    if (trial?.action) schedule();
    } catch(e) {
      stage.classList.remove('tk-weapons-away');
      // Failed animation must not leave the idle swords or uncut hand invisible.
      if(background)background.width=background.width;
      if(foreground)foreground.width=foreground.width;
      if(trial)trial.action=null;
      sprite.src=heroForms[stance()].path;
      console.warn('MONARCH Arbiter animation:',e);
    }
  }

  function schedule() {
    if(lite()){if(frame||trial?.action||background||foreground)stopVisual(view()?.querySelector('.tk-stage'));return;}
    if (!frame) frame = requestAnimationFrame(draw);
  }


  monarchHook('render',p=>function(){if(arbiterActive())sync();const r=p.apply(this,arguments);decorate();return r;});
  function ready(){if(active())schedule();}
  for(const im of [hero,holyHero,swordArt,...impacts])im.addEventListener('load',ready);
  window.addEventListener('resize',()=>{if(active())schedule();});
  if(active())decorate();
})();
