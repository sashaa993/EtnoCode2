
(()=>{'use strict';
const KEY='excursocode-2026-v1', OLD_KEY='ethnokod-2026-v3', chapters=Array.from(document.querySelectorAll('.chapter'));
const tasks=Array.from(document.querySelectorAll('.challenge'));
const toastNode=document.getElementById('toast'), validTaskIds=new Set(tasks.map(x=>x.dataset.task));
const avatarSet=['🧭','🌿','⭐','🦊'];
let state={nickname:'',avatar:'🧭',completed:[]};
try{const saved=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem(OLD_KEY)||'null');if(saved&&typeof saved==='object'){state.nickname=typeof saved.nickname==='string'?saved.nickname.slice(0,24):'';state.avatar=avatarSet.includes(saved.avatar)?saved.avatar:'🧭';state.completed=Array.isArray(saved.completed)?[...new Set(saved.completed.filter(x=>validTaskIds.has(x)))]:[]}}catch(e){}
const done=new Set(state.completed);
let pendingAvatar=state.avatar;
let toastTimeout;
const pairErrorTimers = new WeakMap();
const guideCache=new WeakMap();
function getGuide(task){
  if(guideCache.has(task))return guideCache.get(task);
  let guide={};
  try{guide=JSON.parse(task.dataset.elikGuide||'{}')}catch(e){}
  guideCache.set(task,guide);
  return guide;
}
function showElikHint(task,message,bringIntoView=false){
  elikReaction(task,'hint',message||getGuide(task).start||'Внимательно посмотри на историю и варианты.');
  const mentor=task.closest('.chapter')?.querySelector('.mentor-side');
  if(bringIntoView&&mentor&&window.matchMedia('(max-width:680px)').matches){
    mentor.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
  }
}
function taskHint(task){
  const guide=getGuide(task),kind=task.dataset.kind;
  if(kind==='single'){
    const hasWrong=!!task.querySelector('.choice.wrong');
    return hasWrong&&!done.has(task.dataset.task)?guide.afterWrong||guide.start:guide.start;
  }
  if(kind==='multi'){
    const group=task.querySelector('.multi-choices');
    const correct=new Set(group.dataset.answer.split(','));
    const selected=new Set([...group.querySelectorAll('.choice[aria-pressed="true"]')].map(x=>x.dataset.choice));
    const remaining=[...correct].filter(key=>!selected.has(key));
    if(remaining.length){
      const next=remaining[0];
      return guide.next?.[next]||guide.start;
    }
    return guide.ready||guide.start;
  }
  if(kind==='match'){
    const last=task.dataset.currentPair??task.dataset.guidePairKey;
    if(last!==undefined){
      const left=task.querySelector(`.pair-option[data-side="left"][data-key="${CSS.escape(last)}"]`);
      if(left&&!left.classList.contains('matched'))return guide.match?.[Number(last)]?.[0]||guide.start;
    }
    const left=[...task.querySelectorAll('.pair-option[data-side="left"]')].find(x=>!x.classList.contains('matched'));
    if(left)return guide.match?.[Number(left.dataset.key)]?.[0]||guide.start;
    return guide.start;
  }
  if(kind==='order'){
    const count=task.querySelectorAll('.order-item.ordered').length;
    return guide.steps?.[count]||guide.start;
  }
  return guide.start;
}

function clearPairError(task){
  const timer = pairErrorTimers.get(task);
  if(timer)clearTimeout(timer);
  pairErrorTimers.delete(task);
  delete task.dataset.pairCooldown;
  task.querySelectorAll('.pair-option.pair-error').forEach(button=>{
    button.classList.remove('pair-error');
    button.removeAttribute('aria-invalid');
  });
}
function redrawMatchLines(task){
  const matching=task.querySelector('.matching');
  if(!matching)return;
  let overlay=matching.querySelector(':scope > .match-lines');
  if(!overlay){
    overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
    overlay.setAttribute('class','match-lines');
    overlay.setAttribute('aria-hidden','true');
    matching.appendChild(overlay);
  }
  overlay.replaceChildren();
  const box=matching.getBoundingClientRect();
  if(!box.width||!box.height)return;
  overlay.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
  task.querySelectorAll('.pair-option[data-side="left"].matched').forEach(left=>{
    const right=Array.from(task.querySelectorAll('.pair-option[data-side="right"].matched')).find(x=>x.dataset.key===left.dataset.key);
    if(!right)return;
    const l=left.getBoundingClientRect(),r=right.getBoundingClientRect();
    const x1=l.right-box.left-1,y1=l.top+l.height/2-box.top;
    const x2=r.left-box.left+1,y2=r.top+r.height/2-box.top;
    const d=`M ${x1} ${y1} C ${(x1+x2)/2} ${y1}, ${(x1+x2)/2} ${y2}, ${x2} ${y2}`;
    const curve=document.createElementNS('http://www.w3.org/2000/svg','path');
    curve.setAttribute('d',d);
    curve.setAttribute('fill','none');
    curve.setAttribute('stroke','#24884e');
    curve.setAttribute('stroke-width','4');
    curve.setAttribute('stroke-linecap','round');
    overlay.appendChild(curve);
  });
}
function redrawVisibleMatchLines(){
  document.querySelectorAll('.challenge[data-kind="match"]').forEach(task=>{
    if(!task.closest('.screen[hidden]'))redrawMatchLines(task);
  });
}
function tell(msg){toastNode.textContent=msg;toastNode.classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>toastNode.classList.remove('show'),2500)}
function save(){try{localStorage.setItem(KEY,JSON.stringify({nickname:state.nickname,avatar:state.avatar,completed:[...done]}))}catch(e){tell('Этот браузер не сохраняет прогресс')}}
function elikReaction(task,mood,customMessage){
  const chapter=task.closest('.chapter');
  const mentor=chapter && chapter.querySelector('.mentor-side');
  if(!mentor)return;
  const emotions={
    hint:{img:'thinking',alt:'Элик показывает подсказку с поднятым пальцем',title:'Подсказка:',message:'Посмотри на вопрос ещё раз.'},
    thinking:{img:'hello',alt:'Элик приветствует исследователя',title:'Элик рядом!',message:'Изучи историю и выбери ответ. Если понадобится помощь, нажми «💡 Спросить Элика».'},
    error:{img:'support',alt:'Элик поддерживает после ошибки',title:'Попробуй ещё раз!',message:'Ошибаться можно! Проверь свой выбор и попробуй снова. За подсказкой можешь обратиться ко мне по кнопке.'},
    progress:{img:'support',alt:'Элик радуется твоему продвижению',title:'Хороший шаг!',message:'Продолжай! Ты уже немного продвинулся в этом задании.'},
    success:{img:'cheer',alt:'Элик радуется правильному ответу',title:'Отлично получилось!',message:'Верно! Здорово рассуждаешь. Продолжай исследовать — впереди ещё открытия!'},
    complete:{img:'cheer',alt:'Элик поздравляет с завершением раздела',title:'Все задания выполнены!',message:'Ура! Ты справился с обоими заданиями. Можешь перейти к следующей теме или вернуться к своему народу на маршруте.'}
  };
  const current=emotions[mood]||emotions.thinking;
  const img=mentor.querySelector('[data-mentor-image]');
  if(img){const url='assets/elik-'+current.img+'.webp';if(img.getAttribute('src')!==url)img.setAttribute('src',url);img.alt=current.alt;}
  mentor.querySelector('.mentor-words strong').textContent=current.title;
  mentor.querySelector('.mentor-words p').textContent=customMessage||current.message;
  mentor.dataset.mood=mood;
  mentor.classList.remove('mentor-message-animate');
  void mentor.offsetWidth;
  mentor.classList.add('mentor-message-animate');
}
function feedback(task,msg,success,mood){const box=task.querySelector('.feedback');box.textContent=msg;box.classList.toggle('good',!!success);if(mood)elikReaction(task,mood);}
function finish(task){if(done.has(task.dataset.task))return;done.add(task.dataset.task);task.classList.add('is-complete');task.querySelector('.checkmark').hidden=false;task.querySelector('.explanation').hidden=false;
  const chapter=task.closest('.chapter');const allDone=Array.from(chapter.querySelectorAll('.challenge')).every(t=>done.has(t.dataset.task));
  feedback(task,'Верно! Новое открытие в твоём паспорте.',true,allDone?'complete':'success');save();update();tell('Отлично! +1 открытие');}
function update(){const pct=Math.round(done.size/tasks.length*100);document.querySelectorAll('[data-done-count]').forEach(x=>x.textContent=`${done.size} из ${tasks.length}`);document.querySelectorAll('[data-progress-percent],[data-header-progress]').forEach(x=>x.textContent=pct+'%');document.querySelectorAll('[data-meter-fill]').forEach(x=>x.style.width=pct+'%');document.querySelectorAll('[data-nickname],[data-passport-name]').forEach(x=>x.textContent=(state.nickname.trim()||'Исследователь'));for(const group of chapters){const sub=Array.from(group.querySelectorAll('.challenge'));const num=sub.filter(t=>done.has(t.dataset.task)).length;const name=group.dataset.screen;document.querySelectorAll(`[data-chapter-label="${name}"]`).forEach(x=>x.textContent=num+'/2 выполнено');document.querySelectorAll(`[data-chapter-mark="${name}"]`).forEach(x=>x.textContent=num===2?'✓':num===1?'◐':'○');document.querySelectorAll(`[data-chapter-link="${name}"]`).forEach(x=>x.classList.toggle('is-complete',num===2));const badge=document.querySelector(`[data-badge="${name}"]`);if(badge){badge.classList.toggle('unlocked',num===2);badge.querySelector('.badge-icon').textContent=num===2?'🏅':'🔒';badge.querySelector('small').textContent=num+' из 2'}}for(const key of ['rus','tat','udm','mari']){const c=chapters.filter(x=>x.dataset.screen.startsWith(key+'-')).reduce((n,x)=>n+Array.from(x.querySelectorAll('.challenge')).filter(t=>done.has(t.dataset.task)).length,0);const node=document.querySelector(`[data-nation="${key}"]`);if(node){node.textContent=c+'/10';node.classList.toggle('is-complete',c===10)}}document.getElementById('certificate').hidden=done.size!==tasks.length;document.querySelectorAll('.header-avatar[data-avatar-display]').forEach(x=>{x.textContent=state.avatar;});
const passportIcon=document.querySelector('.passport-selected-avatar[data-avatar-display]');if(passportIcon)passportIcon.textContent=state.avatar;}
function markVisual(task){task.classList.add('is-complete');task.querySelector('.checkmark').hidden=false;task.querySelector('.explanation').hidden=false;feedback(task,'Ты уже выполнил это задание.',true);const kind=task.dataset.kind;if(kind==='single'){task.querySelectorAll('.choice').forEach(x=>{x.disabled=true;if(x.dataset.correct==='true')x.classList.add('correct')})}else if(kind==='multi'){const group=task.querySelector('.multi-choices');const correct=new Set(group.dataset.answer.split(','));group.querySelectorAll('.choice').forEach(x=>{const right=correct.has(x.dataset.choice);x.classList.toggle('correct',right);x.setAttribute('aria-pressed',String(right));const letter=x.querySelector('.letter');if(letter)letter.textContent=right?'✓':'□';x.disabled=true});const c=task.querySelector('.check-answer');if(c)c.disabled=true;}else if(kind==='match'){task.querySelectorAll('.pair-option').forEach(x=>{x.disabled=true;x.classList.add('matched')})}else if(kind==='order'){task.querySelectorAll('.order-item').forEach(x=>{x.disabled=true;x.classList.add('ordered');x.style.order=String(-10+Number(x.dataset.step))})}}
function navigate(){
  const raw=decodeURIComponent(location.hash.slice(1)||'home');
  const match=raw.match(/^route\/(rus|tat|udm|mari)$/);
  let target=match?'route':raw;
  if(!document.querySelector(`[data-screen="${CSS.escape(target)}"]`))target='home';
  document.querySelectorAll('.screen').forEach(x=>x.hidden=x.dataset.screen!==target);
  const curr=['home','route','passport','about'].includes(target)?target:'route';
  document.querySelectorAll('.sidebar-nav a,.bottom-nav a').forEach(x=>{if(x.getAttribute('href')==='#'+curr)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});
  const focusMain=()=>document.getElementById('content').focus({preventScroll:true});
  if(match){
    const nation=match[1];
    const showNation=()=>{
      const group=document.getElementById('folk-'+nation);
      if(!group || document.querySelector('[data-screen="route"]').hidden)return;


      const root=document.documentElement, previous=root.style.scrollBehavior;
      root.style.scrollBehavior='auto';
      const y=window.scrollY+group.getBoundingClientRect().top-26;
      window.scrollTo({top:Math.max(0,y),left:0,behavior:'instant'});
      root.style.scrollBehavior=previous;
      group.focus({preventScroll:true});
    };
    showNation();
    requestAnimationFrame(showNation);
  }else{
    const root=document.documentElement, previous=root.style.scrollBehavior;
    root.style.scrollBehavior='auto';
    window.scrollTo({top:0,left:0,behavior:'instant'});
    root.style.scrollBehavior=previous;
    if(target!=='home')focusMain();
  }
  const chapter=document.querySelector(`.chapter[data-screen="${CSS.escape(target)}"]`);
  if(chapter){const all=Array.from(chapter.querySelectorAll('.challenge')).every(t=>done.has(t.dataset.task));elikReaction(chapter.querySelector('.challenge'),all?'complete':'thinking')}
  requestAnimationFrame(redrawVisibleMatchLines);
}

document.addEventListener('click',event=>{
  const a=event.target.closest('a[href^="#route/"]');
  if(!a || !/^#route\/(rus|tat|udm|mari)$/.test(a.getAttribute('href')))return;
  event.preventDefault();
  const destination=a.getAttribute('href');
  if(location.hash!==destination)location.hash=destination;
  navigate();
});

function randomizeChildren(parent, selector){
  if(!parent)return;
  const arr=Array.from(parent.querySelectorAll(':scope > '+selector));
  for(let i=arr.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]]=[arr[j],arr[i]];
  }
  for(const node of arr)parent.appendChild(node);
}
function shuffleTaskOptions(){
  for(const task of tasks){
    const kind=task.dataset.kind;
    if(kind==='single' || kind==='multi'){
      const container=task.querySelector('.choices');
      randomizeChildren(container,'.choice');
      if(kind==='single'){
        task.querySelectorAll('.choices > .choice').forEach((btn,i)=>{
          const letter=btn.querySelector('.letter');
          if(letter)letter.textContent=['А','Б','В','Г','Д','Е'][i]||String(i+1);
        });
      }
    }else if(kind==='order'){
      randomizeChildren(task.querySelector('.order-choices'),'.order-item');
    }else if(kind==='match'){
      const cols=task.querySelectorAll('.match-col');
      if(cols.length===2){
        randomizeChildren(cols[0],'.pair-option');

        for(let i=0;i<20;i++){
          randomizeChildren(cols[1],'.pair-option');
          const left=Array.from(cols[0].querySelectorAll('.pair-option'));
          const right=Array.from(cols[1].querySelectorAll('.pair-option'));
          if(left.every((x,j)=>x.dataset.key!==right[j].dataset.key))break;
        }
      }
    }
  }
}

document.addEventListener('click',event=>{
const avatar=event.target.closest('button[data-avatar]');if(avatar){pendingAvatar=avatar.dataset.avatar;document.querySelectorAll('[data-avatar]').forEach(x=>x.setAttribute('aria-pressed',String(x===avatar)));document.getElementById('profile-message').textContent='Нажми «Сохранить имя и аватар», чтобы сохранить изменения.';return}
const hintBtn=event.target.closest('.hint-toggle');if(hintBtn){const hintTask=hintBtn.closest('.challenge');showElikHint(hintTask,taskHint(hintTask),true);return}
const task=event.target.closest('.challenge');if(!task||done.has(task.dataset.task))return;
const single=event.target.closest('.choice[data-correct]');if(single){if(single.dataset.correct==='true'){single.classList.add('correct');task.querySelectorAll('.choice').forEach(x=>x.disabled=true);finish(task)}else{single.classList.add('wrong');feedback(task,'Попробуй ещё раз.',false,'error')}return}
const multi=event.target.closest('.multi-choices .choice');if(multi){const active=multi.getAttribute('aria-pressed')==='true';multi.setAttribute('aria-pressed',String(!active));multi.querySelector('.letter').textContent=active?'□':'✓';return}
const multiCheck=event.target.closest('.check-answer');if(multiCheck){const group=task.querySelector('.multi-choices');const wanted=group.dataset.answer.split(',').sort().join(',');const selected=Array.from(group.querySelectorAll('[aria-pressed="true"]')).map(x=>x.dataset.choice).sort().join(',');if(selected===wanted){const correct=new Set(group.dataset.answer.split(','));group.querySelectorAll('.choice').forEach(x=>{const right=correct.has(x.dataset.choice);x.classList.toggle('correct',right);x.setAttribute('aria-pressed',String(right));const letter=x.querySelector('.letter');if(letter)letter.textContent=right?'✓':'□';x.disabled=true});multiCheck.disabled=true;finish(task)}else{feedback(task,'В выборе есть неточность. Проверь отмеченные ответы.',false,'error')}return}
const pair=event.target.closest('.pair-option');if(pair){
  if(pair.disabled || task.dataset.pairCooldown==='1')return;
  if(pair.dataset.side==='left'){
    task.querySelectorAll('.pair-option[data-side="left"]').forEach(x=>x.classList.remove('selected'));
    pair.classList.add('selected');task.dataset.currentPair=pair.dataset.key;task.dataset.guidePairKey=pair.dataset.key;
    feedback(task,'Выбери объяснение справа.',false);
  }else{
    if(task.dataset.currentPair===undefined){feedback(task,'Сначала выбери название слева.',false);return}
    const left=task.querySelector(`.pair-option[data-side="left"][data-key="${task.dataset.currentPair}"]`);
    if(pair.dataset.key===task.dataset.currentPair){
      clearPairError(task);
      left.disabled=true;pair.disabled=true;left.classList.remove('selected');left.classList.add('matched');pair.classList.add('matched');delete task.dataset.currentPair;delete task.dataset.guidePairKey;
      redrawMatchLines(task);
      const count=task.querySelectorAll('.pair-option[data-side="left"].matched').length;
      task.querySelector('.match-summary').textContent=`Соединено ${count} из 3`;
      if(count===3)finish(task);else{feedback(task,'Пара найдена!',true,'progress')}
    }else{
      left.classList.remove('selected');
      left.classList.add('pair-error');pair.classList.add('pair-error');
      left.setAttribute('aria-invalid','true');pair.setAttribute('aria-invalid','true');
      delete task.dataset.currentPair;
      task.dataset.pairCooldown='1';
      feedback(task,'Это не пара. Попробуй другое объяснение.',false,'error');
      const timer=setTimeout(()=>clearPairError(task),1000);
      pairErrorTimers.set(task,timer);
    }
  }
  return;
}
const step=event.target.closest('.order-item');if(step){const total=task.querySelectorAll('.order-item').length;const selected=task.querySelectorAll('.order-item.ordered').length;const expected=selected;if(Number(step.dataset.step)===expected){step.disabled=true;step.classList.add('ordered');step.style.order=String(-10+expected);step.querySelector('.order-number').textContent=String(expected+1);task.querySelector('.order-progress').textContent=`Шаг ${Math.min(expected+2,total)} из ${total}`;if(expected+1===total)finish(task);else{feedback(task,'Шаг выполнен. Продолжай.',true,'progress')}}else{feedback(task,'Этот шаг пока не подходит.',false,'error')}return}
});
document.getElementById('nickname').addEventListener('input',()=>{document.getElementById('profile-message').textContent='Нажми «Сохранить имя и аватар», чтобы сохранить изменения.';});
document.getElementById('profile-form').addEventListener('submit',e=>{e.preventDefault();const input=document.getElementById('nickname');state.nickname=input.value.trim().slice(0,24);state.avatar=pendingAvatar;save();update();document.getElementById('profile-message').textContent='Имя и аватар сохранены!'});
document.getElementById('reset-progress').addEventListener('click',()=>{if(!confirm('Сбросить все достижения и начать путешествие заново?'))return;done.clear();state.nickname='';state.avatar='🧭';pendingAvatar='🧭';document.getElementById('nickname').value='';document.querySelectorAll('[data-avatar]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.avatar==='🧭')));for(const t of tasks){clearPairError(t);t.querySelectorAll('.match-lines').forEach(line=>line.remove());t.classList.remove('is-complete');t.querySelector('.checkmark').hidden=true;t.querySelector('.explanation').hidden=true;t.querySelectorAll('.choice,.pair-option').forEach(x=>{x.disabled=false;x.classList.remove('correct','wrong','matched','selected','ordered','pair-error');x.removeAttribute('aria-invalid');x.style.order='';if(x.hasAttribute('aria-pressed'))x.setAttribute('aria-pressed','false');const letter=x.querySelector('.letter');if(letter && t.dataset.kind==='multi')letter.textContent='□';const order=x.querySelector('.order-number');if(order)order.textContent='○'});const c=t.querySelector('.check-answer');if(c)c.disabled=false;const feedbackBox=t.querySelector('.feedback');feedbackBox.textContent='';feedbackBox.classList.remove('good');const summary=t.querySelector('.match-summary');if(summary)summary.textContent='Соединено 0 из 3';const progress=t.querySelector('.order-progress');if(progress)progress.textContent='Шаг 1 из 3';delete t.dataset.currentPair;delete t.dataset.guidePairKey;}for(const ch of chapters)elikReaction(ch.querySelector('.challenge'),'thinking');save();update();tell('Путешествие начато заново')});
document.getElementById('print-certificate').addEventListener('click',()=>window.print());


const mentorOnPhone=window.matchMedia('(max-width: 680px)');
function positionMobileMentors(){
  for(const chapter of chapters){
    const grid=chapter.querySelector('.chapter-grid');
    const main=chapter.querySelector('.chapter-main');
    const mentor=chapter.querySelector('.mentor-side');
    const first=main && main.querySelector('.challenge');
    if(!grid || !main || !mentor || !first)continue;
    if(mentorOnPhone.matches){
      if(first.nextElementSibling!==mentor)first.insertAdjacentElement('afterend',mentor);
    }else if(mentor.parentElement!==grid){
      grid.appendChild(mentor);
    }
  }
}
if(mentorOnPhone.addEventListener)mentorOnPhone.addEventListener('change',positionMobileMentors);
else mentorOnPhone.addListener(positionMobileMentors);
positionMobileMentors();
window.addEventListener('hashchange',navigate);
window.addEventListener('resize',()=>requestAnimationFrame(redrawVisibleMatchLines));
shuffleTaskOptions();
const field=document.getElementById('nickname');field.value=state.nickname;
document.querySelectorAll('[data-avatar]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.avatar===state.avatar)));
for(const task of tasks)if(done.has(task.dataset.task))markVisual(task);
update();navigate();
})();
