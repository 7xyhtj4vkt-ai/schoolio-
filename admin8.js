(()=>{
const v=document.getElementById('v');
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e};
const field=(ph,parent)=>{const i=el('input','',parent);i.placeholder=ph;i.setAttribute('aria-label',ph);return i};
const msg=t=>document.getElementById('m').textContent=t||'';
async function panel(box){
  box.textContent='';
  const s=await db.from('schools').select('*').order('name');
  const c=await db.from('classes').select('id,school_id,grade,letter,academic_years!inner(is_current)').eq('academic_years.is_current',true).order('grade').order('letter');
  const it=await db.from('meal_items').select('id,school_id,name,active').order('name');
  if(s.error||c.error)return msg('Ошибка базы: '+(s.error||c.error).message);
  const run=(btn,fn,args)=>btn.onclick=async()=>{btn.disabled=true;const r=await db.rpc(fn,args());btn.disabled=false;
    if(r.error)return msg(r.error.code=='23505'?'Такой класс уже есть':r.error.message);msg('Сохранено');panel(box)};
  if(box.dataset.super){
    for(const school of s.data){
      el('h3',school.name,box);
      el('p','Классы: '+(c.data.filter(x=>x.school_id==school.id).map(x=>x.grade+x.letter).join(', ')||'пока нет'),box);
      const e=field('Почта администратора школы',box);
      run(el('button','Назначить администратором',box),'assign_school_admin',()=>({p_email:e.value,p_school:school.id}));
    }
    el('h3','Новая школа',box);
    const name=field('Название школы',box);
    run(el('button','Создать школу',box),'create_school',()=>({p_name:name.value}));
    return;
  }
  for(const school of s.data){
    el('h3',school.name,box);
    el('p','Классы: '+(c.data.filter(x=>x.school_id==school.id).map(x=>x.grade+x.letter).join(', ')||'пока нет'),box);
    for(const k of c.data.filter(x=>x.school_id==school.id)){
      const bt=el('button','Новый код для '+k.grade+k.letter,box),out=el('p','',box);
      bt.onclick=async()=>{bt.disabled=true;const r=await db.rpc('create_class_code',{p_class:k.id});bt.disabled=false;
        if(r.error)return msg(r.error.message);out.textContent='Код '+k.grade+k.letter+': '+r.data+' (сохраните, прежний отключён)'};
    }
    const g=field('Номер класса (1–11)',box);g.type='number';g.min=1;g.max=11;
    const l=field('Буква',box);l.maxLength=1;
    run(el('button','Добавить класс',box),'add_class',()=>({p_school:school.id,p_grade:Number(g.value),p_letter:l.value}));
    el('h3','Классный руководитель и столовая',box);
    const ce=field('Почта классного руководителя',box),sel=el('select','',box);sel.setAttribute('aria-label','Класс');
    for(const k of c.data.filter(x=>x.school_id==school.id))el('option',k.grade+k.letter,sel).value=k.id;
    run(el('button','Назначить классным руководителем',box),'assign_staff',()=>({p_email:ce.value,p_school:school.id,p_role:'class_teacher',p_class:sel.value||null}));
    const se=field('Почта сотрудника столовой',box);
    run(el('button','Назначить в столовую',box),'assign_staff',()=>({p_email:se.value,p_school:school.id,p_role:'canteen'}));
    const det=el('details','',box);el('summary','Время питания по параллелям',det).style.cssText='font-size:18px;font-weight:600;padding:12px 0';
    const tm=await db.from('meal_times').select('grade,starts,ends').eq('school_id',school.id).order('grade');
    for(const x of tm.data||[])el('p',x.grade+' классы: '+x.starts.slice(0,5)+'–'+x.ends.slice(0,5),det);
    const sl=el('select','',det);sl.setAttribute('aria-label','Параллель');for(let i=1;i<=11;i++)el('option',i+' классы',sl).value=i;
    const time=label=>{el('p',label,det);const i=field(label,det);i.type='time';return i};
    const from=time('Начало'),to=time('Конец');
    el('p','За сколько минут до начала показывать столовой',det);const lead=field('Минуты',det);lead.type='number';lead.value=school.lead_min;
    run(el('button','Сохранить время',det),'set_meal_time',()=>({p_school:school.id,p_grade:Number(sl.value),p_from:from.value||null,p_to:to.value||null,p_lead:Number(lead.value)}));
    el('h3','Позиции питания',box);
    for(const m of (it.data||[]).filter(x=>x.school_id==school.id))
      run(el('button',m.name+(m.active?': включена (отключить)':': отключена (включить)'),box),'toggle_item',()=>({p_item:m.id}));
    const mn=field('Новая позиция, например Обед',box);
    run(el('button','Добавить позицию',box),'add_item',()=>({p_school:school.id,p_name:mn.value}));
  }
  for(const school of s.data){
    el('h3','Перевод на следующий год: '+school.name,box);
    const show=el('button','Показать, что изменится',box),out=el('div','',box);
    show.onclick=async()=>{out.textContent='';const p=await db.rpc('promote_preview',{p_school:school.id});
      if(p.error)return msg(p.error.message);if(!p.data.length)return el('p','Классов нет.',out);
      for(const x of p.data)el('p',x.old_name+' → '+x.new_name+', учеников: '+x.students,out);
      el('p','Отменить перевод на сайте пока нельзя. Для подтверждения введите ПЕРЕВЕСТИ.',out);
      const w=field('Подтверждение',out),go=el('button','Перевести классы',out);
      run(go,'promote_classes',()=>({p_school:school.id,p_year:p.data[0].year_id}));
      const act=go.onclick;go.onclick=()=>w.value.trim()=='ПЕРЕВЕСТИ'?act():msg('Введите слово ПЕРЕВЕСТИ')};
  }
  if(!box.dataset.super)return;
  for(const school of s.data){
    el('h3','Администратор: '+school.name,box);
    const e=field('Почта пользователя',box);
    run(el('button','Назначить администратором',box),'assign_school_admin',()=>({p_email:e.value,p_school:school.id}));
  }
  el('h3','Новая школа',box);
  const n=field('Название школы',box);
  run(el('button','Создать школу',box),'create_school',()=>({p_name:n.value}));
}
async function orderForm(w,grade){
  const limit=grade==2||grade==3?'14:00':'11:30';
  const d=el('input','',w);d.type='date';d.setAttribute('aria-label','Дата питания');
  const [day,time]=new Date().toLocaleString('sv',{timeZone:'Europe/Moscow'}).split(' ');
  const t=new Date(day+'T12:00');if(time.slice(0,5)>=limit)t.setDate(t.getDate()+1);d.value=t.toLocaleDateString('sv');
  el('p','Изменить или отменить заказ можно до '+limit+' по Москве в день питания.',w);
  const list=el('div','',w);let turn=0;
  const glass='width:auto;min-width:48px;margin:0;border:1px solid #fff8;border-radius:16px;background:linear-gradient(#5b9bffdd,#1d5fd0dd);box-shadow:inset 0 1px 1px #fff9,0 4px 12px #1d5fd033;-webkit-backdrop-filter:blur(12px)';
  const button=(title,parent,fn)=>{const b=el('button',title,parent);b.style.cssText=glass+';width:100%;margin:6px 0';b.onclick=fn;return b};
  const ask=(title,lines)=>new Promise(done=>{const back=el('div','',document.body);back.style.cssText='position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;padding:24px;background:#0006;-webkit-backdrop-filter:blur(8px)';
    const box=el('div','',back);box.setAttribute('role','dialog');box.style.cssText='width:100%;max-width:340px;max-height:80vh;overflow:auto;padding:4px 18px 14px;border-radius:26px;background:Canvas;color:CanvasText';
    el('h3',title,box);for(const l of lines)el('p',l,box);
    const close=x=>{back.remove();done(x)};button('Да',box,()=>close(true));button('Нет',box,()=>close(false))});
  const load=async()=>{const mine=++turn;list.textContent='';msg('');
    const it=await db.from('meal_items').select('id,name,active').order('name');
    const o=await db.from('orders').select('status,order_lines(item_id,qty)').eq('meal_date',d.value).maybeSingle();
    if(mine!=turn)return;
    if(it.error||o.error)return msg((it.error||o.error).message);
    const have={};if(o.data&&o.data.status=='saved')for(const x of o.data.order_lines)have[x.item_id]=x.qty;
    const saved=Object.keys(have).length>0,add={};
    const describe=q=>it.data.filter(m=>q[m.id]).map(m=>m.name+' × '+q[m.id]);
    if(saved){el('h3','Мой заказ',list);for(const l of describe(have))el('p',l,list);el('h3','Дозаказать',list)}
    let send;
    for(const m of it.data.filter(m=>m.active)){
      const row=el('div','',list);row.style.cssText='display:flex;align-items:center;gap:10px;margin:10px 0';
      el('span',m.name,row).style.marginRight='auto';
      const minus=el('button','−',row),n=el('b','0',row),plus=el('button','+',row);
      minus.style.cssText=plus.style.cssText=glass;minus.setAttribute('aria-label','Убрать: '+m.name);plus.setAttribute('aria-label','Добавить: '+m.name);
      const step=x=>{add[m.id]=Math.max(0,Math.min(5-(have[m.id]||0),(add[m.id]||0)+x));n.textContent=add[m.id];send.disabled=!Object.values(add).some(v=>v)};
      minus.onclick=()=>step(-1);plus.onclick=()=>step(1);
    }
    const save=async(lines,done)=>{const r=await db.rpc('save_order',{p_date:d.value,p_lines:lines});if(r.error)return msg(r.error.message);await load();msg(done)};
    const when='На '+d.value.split('-').reverse().join('.');
    send=button(saved?'Отправить дополнительный заказ':'Сохранить заказ',list,async()=>{
      if(!await ask(saved?'Отправить дополнительный заказ?':'Вы уверены в своём заказе?',[when,...describe(add)]))return;
      const total={...have};for(const [k,q] of Object.entries(add))if(q)total[k]=(total[k]||0)+q;
      send.disabled=true;await save(total,saved?'Дополнительный заказ отправлен':'Заказ отправлен')});
    send.disabled=true;
    if(saved)button('Отменить заказ',list,async()=>{if(await ask('Вы уверены, что хотите отменить заказ?',[when,...describe(have)]))await save({},'Заказ отменён')});
  };
  d.onchange=load;await load();
}
function dated(w,draw){
  const d=el('input','',w);d.type='date';d.setAttribute('aria-label','Дата питания');d.value=new Date().toLocaleDateString('sv',{timeZone:'Europe/Moscow'});
  const out=el('div','',w);let turn=0;
  const load=async()=>{const mine=++turn;out.textContent='';msg('');const next=el('div','',out);await draw(next,d.value,load);if(mine!=turn)next.remove()};
  d.onchange=load;load();return load;
}
const act=(parent,title,fn,args,load)=>{const b=el('button',title,parent);b.onclick=async()=>{b.disabled=true;const r=await db.rpc(fn,args);if(r.error){b.disabled=false;return msg(r.error.message)}await load();msg('Готово')}};
const state=(x)=>({sent:'отправлена',accepted:'принята',rejected:'отклонена'})[x];
function curator(w,k){
  el('h2','Куратор '+k.label,w);
  dated(w,async(o,date,load)=>{const r=await db.rpc('curator_view',{p_class:k.id,p_date:date});if(r.error)return msg(r.error.message);const x=r.data;
    for(const st of x.students)el('p',st.name+': '+(st.order||'нет заказа'),o);
    el('h3',x.sent?'Изменения после отправки':'Основная заявка',o);
    for(const l of x.pending)el('p',l.name+': '+(x.sent&&l.qty>0?'+':'')+l.qty,o);
    if(x.pending.length)act(o,x.sent?'Отправить дополнительную':'Отправить в столовую','send_request',{p_class:k.id,p_date:date},load);else el('p','Отправлять нечего.',o);
    for(const q of x.requests)el('p','№'+q.number+(q.main?' основная, ':' дополнительная, ')+state(q.status),o);
  });
}
function canteen(w,school){
  el('h2','Столовая',w);
  const load=dated(w,async(o,date,load)=>{const r=await db.rpc('canteen_view',{p_school:school,p_date:date});if(r.error)return msg(r.error.message);
    if(!r.data.length)return el('p','Заявки появятся ко времени питания классов.',o);
    const sum=list=>{const t={};for(const q of list)if(q.main||q.status=='accepted')for(const l of q.lines||[])t[l.name]=(t[l.name]||0)+l.qty;return Object.entries(t).map(([n,q])=>n+': '+q).join(', ')};
    const lines=(q,box)=>{el('p','№'+q.number+', '+state(q.status)+', '+q.author+', '+q.time,box);
      for(const l of q.lines||[])el('p',l.name+': '+(!q.main&&l.qty>0?'+':'')+l.qty,box);
      if(q.status=='sent'){act(box,'Принять','decide_request',{p_id:q.id,p_accept:true},load);if(!q.main)act(box,'Отклонить','decide_request',{p_id:q.id,p_accept:false},load)}};
    const card=title=>{const c=el('section','',o);c.style.cssText='border:1px solid #8886;border-radius:18px;padding:0 14px 12px;margin:14px 0';el('h3',title,c);return c};
    const head=q=>q.class+(q.from?', '+q.from+'–'+q.to:'');
    for(const q of r.data.filter(q=>q.main)){const c=card(head(q));lines(q,c);el('p','Итого по классу: '+sum(r.data.filter(x=>x.class==q.class)),c)}
    const extra=r.data.filter(q=>!q.main);
    if(extra.length){el('h2','Дополнительные заявки',o);for(const q of extra)lines(q,card(head(q)))}
    el('h3','Всего по школе',o);el('p',sum(r.data),o);
  });
  const timer=setInterval(()=>w.isConnected?load():clearInterval(timer),60000);
}
function teacher(w){
  const box=el('div','',w);
  const load=async()=>{const r=await db.rpc('teacher_classes');if(r.error)return msg(r.error.message);box.textContent='';
    for(const k of r.data){el('h2','Классный руководитель '+k.label,box);
      el('p','Ученики: '+(k.students.join(', ')||'пока нет'),box);
      for(const c of k.curators){el('p','Куратор: '+c.email,box);act(box,'Снять куратора','remove_curator',{p_class:k.id,p_user:c.id},load)}
      const e=field('Почта куратора',box),b=el('button','Назначить куратором',box);
      b.onclick=async()=>{b.disabled=true;const x=await db.rpc('assign_staff',{p_email:e.value,p_school:k.school,p_role:'curator',p_class:k.id});b.disabled=false;
        if(x.error)return msg(x.error.message);await load();msg('Куратор назначен')};
      dated(el('div','',box),async(o,date)=>{const j=await db.rpc('journal',{p_class:k.id,p_date:date});if(j.error)return msg(j.error.message);
        el('p','Заказали: '+j.data.filter(x=>x.order).length+' из '+j.data.length,o);
        const t=el('table','',o);t.style.cssText='width:100%;border-collapse:collapse;font-size:14px';
        const row=(cells,tag)=>{const tr=el('tr','',t);for(const c of cells)el(tag,c,tr).style.cssText='border:1px solid #8886;padding:6px;text-align:left;vertical-align:top'};
        row(['Ученик','Всего за день','Дополнительно'],'th');
        for(const x of j.data)row([x.name,x.order||'—',x.extra||'—'],'td');
      });
    }};
  return load();
}
async function student(){
  const mark=el('div','',v);mark.id='join';
  const a=await db.from('role_assignments').select('role').eq('role','school_admin');
  if(a.data&&a.data.length){
    v.textContent='';const w=el('div','',v);w.id='join';el('h2','Администратор школы',w);
    const box=el('div','',w);el('button','Выйти',w).onclick=()=>db.auth.signOut();return panel(box);
  }
  const st=await db.from('role_assignments').select('role,school_id').in('role',['class_teacher','curator','canteen']);
  if(st.data&&st.data.length){
    const cl=await db.rpc('curator_classes');if(cl.error)return msg(cl.error.message);
    v.textContent='';const w=el('div','',v);w.id='join';
    if(st.data.some(x=>x.role=='class_teacher'))await teacher(w);
    for(const k of cl.data)curator(w,k);
    for(const x of st.data.filter(x=>x.role=='canteen'))canteen(w,x.school_id);
    const own=await db.rpc('my_class');
    if(own.data){el('h2','Мой заказ, '+own.data,w);await orderForm(el('div','',w),parseInt(own.data))}
    el('button','Выйти',w).onclick=()=>db.auth.signOut();return;
  }
  const r=await db.rpc('my_class');
  if(r.error)return msg(r.error.message);
  if(r.data){
    v.textContent='';const w=el('div','',v);w.id='join';
    el('h2','Вы в классе '+r.data,w);await orderForm(w,parseInt(r.data));
    el('button','Выйти',w).onclick=()=>db.auth.signOut();return;
  }
  el('h3','Я ученик',mark);
  const n=field('Имя и фамилия',mark),k=field('Код класса',mark),bt=el('button','Подключиться к классу',mark);
  bt.onclick=async()=>{bt.disabled=true;const j=await db.rpc('join_class',{p_code:k.value,p_name:n.value});bt.disabled=false;
    if(j.error)return msg(j.error.message);if(!j.data)return msg('Код класса не подходит');mark.remove();student()};
}
const check=()=>{if(v.querySelector('#go')&&!v.querySelector('#join'))student();
const h=v.querySelector('h2');if(h&&h.textContent=='Вы суперадминистратор'&&!v.querySelector('#adm')){
  h.nextElementSibling.textContent='Школы и их администраторы';const box=document.createElement('div');box.id='adm';box.dataset.super='1';v.querySelector('#out').before(box);panel(box)}};
new MutationObserver(check).observe(v,{childList:true});check();
})();
(()=>{const t=document.createElement('p');t.textContent='Версия 13';t.style.cssText='text-align:center;opacity:.6';document.body.append(t)})();
