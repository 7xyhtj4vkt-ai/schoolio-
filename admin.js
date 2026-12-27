(()=>{
const v=document.getElementById('v');
const el=(tag,text,parent)=>{const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e};
const field=(ph,parent)=>{const i=el('input','',parent);i.placeholder=ph;i.setAttribute('aria-label',ph);return i};
const msg=t=>document.getElementById('m').textContent=t||'';
async function panel(box){
  box.textContent='';
  const s=await db.from('schools').select('id,name').order('name');
  const c=await db.from('classes').select('school_id,grade,letter').order('grade').order('letter');
  if(s.error||c.error)return msg('Ошибка базы: '+(s.error||c.error).message);
  const run=(btn,fn,args)=>btn.onclick=async()=>{btn.disabled=true;const r=await db.rpc(fn,args());btn.disabled=false;
    if(r.error)return msg(r.error.code=='23505'?'Такой класс уже есть':r.error.message);msg('Сохранено');panel(box)};
  for(const school of s.data){
    el('h3',school.name,box);
    el('p','Классы: '+(c.data.filter(x=>x.school_id==school.id).map(x=>x.grade+x.letter).join(', ')||'пока нет'),box);
    const g=field('Номер класса (1–11)',box);g.type='number';g.min=1;g.max=11;
    const l=field('Буква',box);l.maxLength=1;
    run(el('button','Добавить класс',box),'add_class',()=>({p_school:school.id,p_grade:Number(g.value),p_letter:l.value}));
  }
  el('h3','Новая школа',box);
  const n=field('Название школы',box);
  run(el('button','Создать школу',box),'create_school',()=>({p_name:n.value}));
}
const check=()=>{const h=v.querySelector('h2');if(h&&h.textContent=='Вы суперадминистратор'&&!v.querySelector('#adm')){
  h.nextElementSibling.textContent='Школы и классы';const box=document.createElement('div');box.id='adm';v.querySelector('#out').before(box);panel(box)}};
new MutationObserver(check).observe(v,{childList:true});check();
})();
