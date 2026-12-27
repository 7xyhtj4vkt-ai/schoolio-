(()=>{
const v=document.getElementById('v');
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e};
const field=(ph,parent)=>{const i=el('input','',parent);i.placeholder=ph;i.setAttribute('aria-label',ph);return i};
const msg=t=>document.getElementById('m').textContent=t||'';
async function panel(box){
  box.textContent='';
  const s=await db.from('schools').select('id,name').order('name');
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
  const load=async()=>{const mine=++turn;list.textContent='';msg('');
    const it=await db.from('meal_items').select('id,name').eq('active',true).order('name');
    const o=await db.from('orders').select('status,order_lines(item_id,qty)').eq('meal_date',d.value).maybeSingle();
    if(mine!=turn)return;
    if(it.error||o.error)return msg((it.error||o.error).message);
    if(!it.data.length)return el('p','Позиций пока нет.',list);
    const qty={};
    for(const m of it.data){const old=o.data&&o.data.order_lines.find(x=>x.item_id==m.id);
      el('p',m.name,list);const i=el('input','',list);i.type='number';i.min=0;i.max=5;i.value=old?old.qty:0;i.setAttribute('aria-label',m.name+', количество');qty[m.id]=i}
    el('p',o.data&&o.data.status=='saved'?'Заказ сохранён.':'Заказа на эту дату нет.',list);
    const save=async(lines,done)=>{const r=await db.rpc('save_order',{p_date:d.value,p_lines:lines});if(r.error)return msg(r.error.message);await load();msg(done)};
    el('button','Сохранить заказ',list).onclick=()=>save(Object.fromEntries(Object.entries(qty).map(([k,i])=>[k,Math.max(0,Math.min(5,parseInt(i.value)||0))])),'Сохранено');
    if(o.data&&o.data.status=='saved')el('button','Отменить заказ',list).onclick=()=>save({},'Заказ отменён');
  };
  d.onchange=load;await load();
}
function dated(w,draw){
  const d=el('input','',w);d.type='date';d.setAttribute('aria-label','Дата питания');d.value=new Date().toLocaleDateString('sv',{timeZone:'Europe/Moscow'});
  const out=el('div','',w);let turn=0;
  const load=async()=>{const mine=++turn;out.textContent='';msg('');const next=el('div','',out);await draw(next,d.value,load);if(mine!=turn)next.remove()};
  d.onchange=load;load();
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
  dated(w,async(o,date,load)=>{const r=await db.rpc('canteen_view',{p_school:school,p_date:date});if(r.error)return msg(r.error.message);
    const total={};for(const q of r.data)if(q.main||q.status=='accepted')for(const l of q.lines||[])total[l.name]=(total[l.name]||0)+l.qty;
    el('h3','Итого',o);for(const [n,q] of Object.entries(total))el('p',n+': '+q,o);
    if(!r.data.length)el('p','Заявок на эту дату нет.',o);
    for(const q of r.data){el('h3','№'+q.number+', '+q.class+(q.main?', основная':', дополнительная'),o);
      el('p',state(q.status)+', '+q.author+', '+q.time,o);
      for(const l of q.lines||[])el('p',l.name+': '+(!q.main&&l.qty>0?'+':'')+l.qty,o);
      if(q.status=='sent'){act(o,'Принять','decide_request',{p_id:q.id,p_accept:true},load);if(!q.main)act(o,'Отклонить','decide_request',{p_id:q.id,p_accept:false},load)}}
  });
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
