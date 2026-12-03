{
/* ============ أدوات عامة ============ */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const ds=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseD=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const today=()=>ds(new Date());
const addD=(s,n)=>{const d=parseD(s);d.setDate(d.getDate()+n);return ds(d)};
const diff=(a,b)=>Math.round((parseD(a)-parseD(b))/864e5);
const fmt=s=>s?parseD(s).toLocaleDateString('ar-u-nu-latn',{weekday:'short',day:'numeric',month:'short'}):'—';
const nowStamp=()=>{const d=new Date();return ds(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
const pct=v=>Math.round(v)+'%';
const httpsOnly=u=>/^https:\/\//i.test(u||'')?u:'';
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2600)}

/* ============ القوائم المرجعية ============ */
const TYPES=['مهمة','خطة دراسية','ملف إنجاز','اختبار','لجنة','خطة علاجية','تقرير','تنمية مهنية'];
const PRIS=['عاجل','عالٍ','متوسط','منخفض'];
const ST={new:'جديدة',doing:'قيد التنفيذ',review:'بانتظار المراجعة',done:'منجزة'};
const VTYPES=['تطويرية','تقييمية','متابعة','تبادلية بين الزملاء'];
const DOM=['التخطيط للدرس','إدارة الصف وبيئة التعلم','الدقة العلمية والتمكن الرياضي','الاستراتيجيات وتنمية التفكير الرياضي','التقويم والتغذية الراجعة','التقنية والتمثيلات الرياضية'];
const BANK=[
 {s:'أهداف الدرس واضحة وقابلة للقياس، وزمن الحصة موزّع بإحكام على مراحلها',i:'الأهداف تُعرض بصيغة عامة ولا ترتبط بمؤشر أداء يُقاس في نهاية الحصة',a:'صياغة هدفين قابلين للقياس لكل حصة، وربط بطاقة الخروج بهما مباشرة',k:'ظهور بطاقة خروج مرتبطة بالأهداف في ثلاث حصص متتالية'},
 {s:'بيئة صفية منضبطة ومحفّزة، وتوظيف فعّال لكل دقيقة من زمن التعلم',i:'تتركّز المشاركة في عدد محدود من الطلبة ويغيب أغلب الصف عن التفاعل',a:'استخدام السبورات الصغيرة أو الاختيار العشوائي لضمان استجابة جميع الطلبة',k:'مشاركة 80% من الطلبة على الأقل في الحصة المتابَعة'},
 {s:'دقة في المصطلحات والرموز الرياضية، وتسلسل سليم لخطوات الحل والبرهان',i:'تُختصر بعض خطوات الحل دون تبرير رياضي، فيرتبك الطلبة متوسطو التحصيل',a:'تطبيق قاعدة «خطوة + مبرّر» في الأمثلة المحلولة على السبورة',k:'تبرير الطلبة لخطوات الحل شفهيًا في الحصة التالية'},
 {s:'أسئلة مفتوحة تستثير التفكير، ومساحة حقيقية للطلبة لشرح استراتيجياتهم في الحل',i:'غلبة الأسئلة المغلقة ذات الإجابة الواحدة وقلة مهام التفكير العليا',a:'إدراج مهمة واحدة منخفضة العتبة عالية السقف في كل حصة',k:'وجود مهمة تفكير عليا في التحضير والتنفيذ معًا'},
 {s:'تقويم تكويني مستمر يكشف الفهم قبل الانتقال إلى مهارة جديدة',i:'التقويم في نهاية الحصة فقط، والأخطاء المفاهيمية لا تُعالج في وقتها',a:'نقطتا تحقق قصيرتان أثناء الحصة، مع تصنيف الأخطاء الشائعة ومعالجتها فورًا',k:'سجل أخطاء شائعة محدَّث للوحدة الحالية'},
 {s:'توظيف موفّق للتمثيلات المتعددة (جبري، بياني، جدولي) وللتقنية في خدمة المفهوم',i:'الاعتماد على التمثيل الجبري وحده دون ربطه بالتمثيل البياني',a:'توظيف GeoGebra أو الرسم اليدوي لربط الصيغة الجبرية بتمثيلها البياني',k:'استخدام تمثيلين على الأقل لمفهوم الدرس'}
];

/* ============ بيانات نموذجية (تتحرك مع التاريخ ليبقى العرض حيًّا) ============ */
function seed(){
 const t0=today(),D=n=>addD(t0,n);
 const teachers=[
  {id:'t1',name:'أ. خالد الحارثي',email:'khalid.h@school.example',periods:18,sections:[['12','12/1'],['12','12/2']],committees:['لجنة الاختبارات']},
  {id:'t2',name:'أ. سعيد البلوشي',email:'saeed.b@school.example',periods:20,sections:[['11','11/1'],['11','11/2']],committees:['لجنة الأنشطة','لجنة الجودة']},
  {id:'t3',name:'أ. محمد الكندي',email:'mohammed.k@school.example',periods:16,sections:[['10','10/1'],['10','10/2']],committees:[]},
  {id:'t4',name:'أ. يوسف الرواحي',email:'yousuf.r@school.example',periods:18,sections:[['10','10/3'],['11','11/3']],committees:['لجنة الاختبارات']},
  {id:'t5',name:'أ. علي الشكيلي',email:'ali.s@school.example',periods:14,sections:[['12','12/3'],['10','10/4']],committees:[]},
  {id:'t6',name:'أ. حمد العامري',email:'hamad.a@school.example',periods:20,sections:[['11','11/4'],['12','12/4']],committees:['لجنة التحصيل','لجنة الأنشطة','لجنة الإرشاد']}
 ];
 const units=[
  ['10','الأعداد الحقيقية والجذور',1,3],['10','المعادلات والمتباينات',4,6],['10','الدوال وتمثيلها',7,10],['10','الهندسة التحليلية',11,13],['10','حساب المثلثات',14,16],['10','الإحصاء',17,18],
  ['11','المتتابعات والمتسلسلات',1,3],['11','الدوال الأسية واللوغاريتمية',4,7],['11','المصفوفات والمحددات',8,10],['11','المتجهات',11,14],['11','الاحتمالات',15,18],
  ['12','النهايات والاتصال',1,4],['12','الاشتقاق وقواعده',5,8],['12','تطبيقات الاشتقاق',9,12],['12','التكامل غير المحدد',13,16],['12','التكامل المحدد وتطبيقاته',17,18]
 ].map((u,i)=>({id:'u'+(i+1),grade:u[0],name:u[1],start:u[2],end:u[3]}));
 const settings={school:'مدرسة ثانوية للبنين',lead:'المعلم الأول للرياضيات',termStart:addD(t0,-95),weeks:18,dayStart:'07:30',periodMin:40,webhook:'',leadEmail:'lead.math@school.example'};
 const S={v:1,settings,teachers,units,progress:{},tasks:[],visits:[],assessments:[],ann:[],res:[],log:[]};
 const cw=weekOf(S,t0), off={t1:-6,t2:-3,t3:-22,t4:-8,t5:0,t6:-14};
 teachers.forEach(t=>t.sections.forEach(([g,c])=>{const k=t.id+'|'+c;S.progress[k]={};units.filter(u=>u.grade===g).forEach(u=>{const e=expectedOf(u,cw);let a=e>=100?100:e>0?clamp(e+off[t.id],0,100):0;if(t.id==='t3'&&e>=100&&u.end===cw-1)a=70;S.progress[k][u.id]=Math.round(a)})}));
 const all=teachers.map(t=>t.id);
 const st=(ids,s,p)=>Object.fromEntries(ids.map(id=>[id,{s,p,at:D(-1)}]));
 const tk=(title,type,ids,due,pri,w,status,notes,extra)=>Object.assign({id:uid('k'),title,type,due:D(due),pri,w,notes:notes||'',created:D(-10),st:status||st(ids,'new',0),att:[],replies:[]},extra||{});
 S.tasks=[
  tk('إعداد اختبار قصير لوحدة حساب المثلثات (نموذجان متكافئان)','اختبار',['t3','t4'],3,'عالٍ',3,{t3:{s:'doing',p:50,at:D(-1)},t4:{s:'doing',p:30,at:D(-2)}},'يُراعى جدول المواصفات وتوزيع المستويات المعرفية 40/40/20'),
  tk('رفع ملف الإنجاز للفترة الأولى على مجلد القسم في OneDrive','ملف إنجاز',all,-2,'عالٍ',2,{t1:{s:'done',p:100,at:D(-3)},t2:{s:'done',p:100,at:D(-4)},t3:{s:'new',p:0,at:D(-9)},t4:{s:'done',p:100,at:D(-2)},t5:{s:'review',p:90,at:D(-2)},t6:{s:'doing',p:60,at:D(-3)}},'المحتوى: الخطة الفصلية، نماذج التقويم، سجل المعالجة، شواهد التنمية المهنية',{att:[{name:'مجلد ملفات الإنجاز',url:'https://onedrive.live.com/'}]}),
  tk('تحليل نتائج الاختبار القصير الأول للصف الحادي عشر','تقرير',['t2'],-6,'متوسط',2,{t2:{s:'done',p:100,at:D(-7)}}),
  tk('خطة علاجية لمهارة «مشتقة الدالة المركبة»','خطة علاجية',['t1','t5','t6'],5,'عاجل',3,{t1:{s:'doing',p:40,at:D(-1)},t5:{s:'new',p:0,at:D(-2)},t6:{s:'new',p:0,at:D(-2)}},'متوسط الأداء في المهارة أقل من 50% في ثلاث شعب'),
  tk('أوراق عمل مسابقة الرياضيات المدرسية','لجنة',['t6'],10,'منخفض',2),
  tk('تحديث الخطة الدراسية لوحدة التكامل غير المحدد','خطة دراسية',['t1'],-1,'عالٍ',2,{t1:{s:'doing',p:70,at:D(-2)}}),
  tk('مراجعة بنك أسئلة الصف العاشر وتصنيفه حسب المهارات','اختبار',['t3','t5'],7,'متوسط',4,{t3:{s:'review',p:90,at:D(-1)},t5:{s:'doing',p:55,at:D(-1)}}),
  tk('ورشة توظيف GeoGebra في تدريس الدوال','تنمية مهنية',all,12,'متوسط',1),
  tk('رصد درجات التقويم المستمر في النظام الإلكتروني','مهمة',all,2,'عالٍ',1,{t1:{s:'done',p:100,at:D(-1)},t2:{s:'doing',p:50,at:D(-1)},t3:{s:'new',p:0,at:D(-5)},t4:{s:'done',p:100,at:D(0)},t5:{s:'done',p:100,at:D(-1)},t6:{s:'doing',p:30,at:D(-2)}}),
  tk('تقرير لجنة الاختبارات للفترة الثانية','تقرير',['t1','t4'],4,'متوسط',3,{t1:{s:'doing',p:20,at:D(-2)},t4:{s:'new',p:0,at:D(-3)}}),
  tk('نشاط إثرائي للطلبة المتفوقين في الهندسة التحليلية','مهمة',['t6'],14,'منخفض',2)
 ];
 S.tasks[1].replies=[{by:'t5',at:D(-2)+' 13:10',text:'رفعت الملف، وأضفت شواهد الورشة الأخيرة. أرجو المراجعة.'}];
 S.tasks[3].replies=[{by:'t1',at:D(-1)+' 11:20',text:'جهّزت ورقة عمل متدرجة من ثلاثة مستويات، سأشاركها مع الزملاء.'}];
 const vs=(tid,d,period,cls,unit,type,status,scores,ack,fu,refl)=>{const v={id:uid('v'),tid,date:D(d),period,cls,unit,type,status,scores:scores||null,feedback:'',ack:!!ack,refl:refl||'',followUp:fu!=null?D(fu):''};if(scores)v.feedback=genFeedback(v,teachers,[]);return v};
 S.visits=[
  vs('t3',-20,3,'10/1','الهندسة التحليلية','تطويرية','done',[3,2,3,2,2,3],false,-3),
  vs('t1',-15,2,'12/1','تطبيقات الاشتقاق','تطويرية','done',[4,3,4,3,3,4],true,null,'سأعمم أسلوب التمثيل البياني على وحدة التكامل.'),
  vs('t2',-10,4,'11/2','المتجهات','تقييمية','done',[3,3,3,3,2,2],true,5,'أعمل على نقاط تحقق أثناء الحصة.'),
  vs('t6',-46,5,'11/4','المصفوفات والمحددات','تطويرية','done',[3,2,3,3,2,2],true,-16),
  vs('t4',2,2,'10/3','حساب المثلثات','تطويرية','planned'),
  vs('t5',4,3,'12/3','التكامل غير المحدد','تقييمية','planned'),
  vs('t3',9,1,'10/2','حساب المثلثات','متابعة','planned'),
  vs('t2',-5,1,'11/1','المتجهات','تبادلية بين الزملاء','done',[4,4,3,4,3,3],false,null)
 ];
 S.visits.forEach(v=>{if(v.scores)v.feedback=genFeedback(v,teachers,S.visits)});
 const sec=(grade)=>teachers.flatMap(t=>t.sections.filter(s=>s[0]===grade).map(s=>({tid:t.id,cls:s[1]})));
 const mk=(title,grade,d,skills,vals)=>({id:uid('a'),title,grade,date:D(d),skills,rows:sec(grade).map((s,i)=>({...s,v:vals[i]}))});
 S.assessments=[
  mk('الاختبار القصير الثاني — الصف الثاني عشر','12',-8,['نهاية دالة كسرية عند نقطة','الاتصال عند نقطة','قواعد الاشتقاق الأساسية','مشتقة الدالة المركبة','معادلة المماس والعمودي'],[[78,72,85,52,66],[74,69,81,47,61],[70,58,77,44,55],[66,55,72,41,50]]),
  mk('اختبار منتصف الفصل — الصف العاشر','10',-14,['حل المعادلات التربيعية','المتباينات المركبة','مجال الدالة ومداها','المسافة ونقطة المنتصف','ميل المستقيم ومعادلته'],[[71,52,63,80,68],[64,47,58,77,62],[75,58,70,83,73],[69,55,61,79,57]])
 ];
 S.ann=[{id:uid('n'),at:D(-1)+' 08:00',text:'اجتماع القسم الأسبوعي يوم الأحد بعد الحصة السادسة، محوره: نتائج الاختبار القصير الثاني وخطط المعالجة.',pin:true},
  {id:uid('n'),at:D(-4)+' 12:30',text:'تم رفع نموذج جدول المواصفات المحدَّث إلى مكتبة الموارد.',pin:false}];
 S.res=[{id:uid('r'),title:'مجلد القسم على OneDrive / SharePoint',url:'https://onedrive.live.com/',cat:'ملفات'},{id:uid('r'),title:'استبانة التأمل الذاتي بعد الزيارة (Microsoft Forms)',url:'https://forms.office.com/',cat:'نماذج'},{id:uid('r'),title:'GeoGebra — أنشطة الدوال والتفاضل',url:'https://www.geogebra.org/',cat:'تقنية'}];
 S.log=[{at:D(-1)+' 11:20',text:'أ. خالد الحارثي حدّث «خطة علاجية لمهارة مشتقة الدالة المركبة» إلى قيد التنفيذ (40%)'},{at:D(-2)+' 13:10',text:'أ. علي الشكيلي رفع ملف الإنجاز وطلب المراجعة'},{at:D(-3)+' 09:00',text:'أُضيف اختبار «الاختبار القصير الثاني — الصف الثاني عشر» إلى تحليل النتائج'}];
 return S;
}
function weekOf(S,d){return clamp(Math.floor(diff(d,S.settings.termStart)/7)+1,1,S.settings.weeks)}
function expectedOf(u,cw){if(cw<u.start)return 0;if(cw>u.end)return 100;return Math.round((cw-u.start+1)/(u.end-u.start+1)*100)}

/* ============ التخزين ============ */
const KEY='mathdept.v1',UK='mathdept.ui';
let S;try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){S=null}
if(!S||!S.teachers)S=seed();
let UI={role:'lead'};try{UI=Object.assign(UI,JSON.parse(localStorage.getItem(UK)||'{}'))}catch(e){}
if(UI.demo===undefined){try{UI.demo=!!localStorage.getItem(KEY)}catch(e){UI.demo=false}}
const B=window.MDBackend||null;
const live=()=>!!(B&&B.active);
const preview=()=>live()&&B.isLead&&UI.role!=='lead';
function pubStats(){const L=S.teachers.map(t=>loadOf(t.id).total);return{loadAvg:Math.round(avg(L)),fair:fairness()}}
const save=()=>{if(live()){if(B.isLead)S.pub=pubStats();B.schedule();return}try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const saveUI=()=>{try{localStorage.setItem(UK,JSON.stringify(UI))}catch(e){}};
const F={q:'',tid:'',state:'',type:''};
let AID=null;

/* ============ منطق المؤشرات ============ */
const T=id=>S.teachers.find(t=>t.id===id);
const tn=id=>T(id)?.name||'—';
const tnShort=id=>tn(id).replace('أ. ','');
const cw=()=>weekOf(S,today());
const late=(k,tid)=>k.st[tid]&&k.st[tid].s!=='done'&&k.due<today();
function taskState(k){const v=Object.values(k.st);if(v.every(x=>x.s==='done'))return'done';if(Object.keys(k.st).some(id=>late(k,id)))return'late';if(v.some(x=>x.s==='review'))return'review';if(v.some(x=>x.s==='doing'))return'doing';return'new'}
const stLabel=s=>s==='late'?'متأخرة':ST[s];
const taskPct=k=>avg(Object.values(k.st).map(x=>x.p));
function assignments(){return S.tasks.flatMap(k=>Object.keys(k.st).map(tid=>({k,tid,a:k.st[tid]})))}
function loadOf(tid){const t=T(id2(tid));const act=assignments().filter(x=>x.tid===tid&&x.a.s!=='done').reduce((s,x)=>s+(+x.k.w||1)*2,0);const fu=S.visits.filter(v=>v.tid===tid&&v.status==='done'&&!v.ack).length;return{periods:t.periods,tasks:act,committees:t.committees.length*3,fu,total:t.periods+act+t.committees.length*3+fu}}
function id2(x){return x}
function gini(a){const n=a.length;if(!n)return 0;const m=avg(a);if(!m)return 0;let s=0;for(const x of a)for(const y of a)s+=Math.abs(x-y);return s/(2*n*n*m)}
function fairness(){return Math.round((1-gini(S.teachers.map(t=>loadOf(t.id).total)))*100)}
function secPacing(tid,cls,grade){const us=S.units.filter(u=>u.grade===grade),w=cw(),p=S.progress[tid+'|'+cls]||{};const e=avg(us.map(u=>expectedOf(u,w))),a=avg(us.map(u=>p[u.id]||0));return{e,a,gap:e-a}}
function teacherGap(tid){const t=T(tid);return avg(t.sections.map(([g,c])=>secPacing(tid,c,g).gap))}
function lastVisitDays(tid){const d=S.visits.filter(v=>v.tid===tid&&v.status==='done').map(v=>v.date).sort().pop();return d?diff(today(),d):null}
function teacherDone(tid){const a=assignments().filter(x=>x.tid===tid);return a.length?a.filter(x=>x.a.s==='done').length/a.length*100:100}
const vAvg=v=>v.scores?avg(v.scores):0;
function lowSkills(){const out=[];S.assessments.forEach(a=>a.skills.forEach((sk,i)=>{const m=avg(a.rows.map(r=>r.v[i]));if(m<60)out.push({a,sk,i,m})}));return out.sort((x,y)=>x.m-y.m)}
function alerts(){
 const A=[],td=today();
 assignments().filter(x=>late(x.k,x.tid)).forEach(x=>A.push({l:'h',t:`«${x.k.title}» متأخرة لدى ${tn(x.tid)} منذ ${diff(td,x.k.due)} يوم`,act:'openTask',id:x.k.id,b:'فتح'}));
 S.teachers.forEach(t=>{const d=lastVisitDays(t.id);const up=S.visits.some(v=>v.tid===t.id&&v.status==='planned');if((d===null||d>30)&&!up)A.push({l:'m',t:`${t.name} بلا زيارة صفية منذ ${d===null?'بداية الفصل':d+' يومًا'} ولا زيارة مجدولة`,act:'newVisit',id:t.id,b:'جدولة'})});
 S.visits.filter(v=>v.status==='done'&&v.followUp&&v.followUp<td&&!S.visits.some(x=>x.tid===v.tid&&x.date>v.date)).forEach(v=>A.push({l:'m',t:`متابعة زيارة ${tn(v.tid)} (${fmt(v.date)}) تجاوزت موعدها دون زيارة لاحقة`,act:'newVisit',id:v.tid,b:'جدولة متابعة'}));
 S.visits.filter(v=>v.status==='done'&&!v.ack).forEach(v=>A.push({l:'l',t:`${tn(v.tid)} لم يطّلع بعد على ملاحظات زيارة ${fmt(v.date)}`,act:'nudge',id:v.id,b:'تذكير'}));
 S.teachers.forEach(t=>{const g=teacherGap(t.id);if(g>=10)A.push({l:g>=15?'h':'m',t:`تأخر ${t.name} عن الخطة الزمنية للمنهج بمتوسط ${Math.round(g)}%`,act:'go',id:'curriculum',b:'التفاصيل'})});
 lowSkills().slice(0,3).forEach(x=>A.push({l:x.m<50?'h':'m',t:`مهارة «${x.sk}» بمتوسط ${Math.round(x.m)}% في ${x.a.title.split('—')[0].trim()}`,act:'remediate',id:x.a.id+'|'+x.i,b:'خطة علاجية'}));
 const L=S.teachers.map(t=>({t,v:loadOf(t.id).total})),m=avg(L.map(x=>x.v));L.filter(x=>x.v>m*1.25).forEach(x=>A.push({l:'m',t:`عبء ${x.t.name} أعلى من متوسط القسم بنسبة ${Math.round((x.v/m-1)*100)}%`,act:'go',id:'load',b:'إعادة التوزيع'}));
 const o={h:0,m:1,l:2};return A.sort((a,b)=>o[a.l]-o[b.l]);
}
function logIt(t){S.log.unshift({at:nowStamp(),text:t});S.log=S.log.slice(0,60)}

/* ============ مولّد الملاحظات التطويرية ============ */
function peerFor(dom,exclude,visits){let best=null;for(const v of visits||S.visits){if(!v.scores||v.tid===exclude)continue;const sc=v.scores[dom];if(sc>=4&&(!best||sc>best.sc))best={tid:v.tid,sc}}return best?best.tid:null}
function genFeedback(v,teachers,visits){
 const sc=v.scores,TT=teachers||S.teachers,name=(TT.find(t=>t.id===v.tid)||{}).name||'';
 const idx=sc.map((s,i)=>({s,i}));
 const str=idx.filter(x=>x.s>=3).sort((a,b)=>b.s-a.s).slice(0,3);
 let gr=idx.filter(x=>x.s<=2).sort((a,b)=>a.s-b.s).slice(0,2);
 if(!gr.length)gr=[idx.slice().sort((a,b)=>a.s-b.s)[0]];
 let t=`الزميل الفاضل ${name}، شكرًا لحسن الاستقبال في حصة ${v.unit||'الرياضيات'} للشعبة ${v.cls||''}.\n\nنقاط القوة التي لاحظتها:\n`;
 t+=str.length?str.map(x=>`• ${BANK[x.i].s}${x.s===4?' (ممارسة متميزة يُستفاد منها على مستوى القسم)':''}.`).join('\n'):'• حرص واضح على إنجاز أهداف الحصة.';
 t+='\n\nأولويتان للتطوير (التركيز على القليل يصنع الأثر):\n';
 gr.forEach((x,n)=>{const b=BANK[x.i];const peer=peerFor(x.i,v.tid,visits);const pn=peer?(TT.find(t=>t.id===peer)||{}).name:'';t+=`${n+1}. ${DOM[x.i]}: ${b.i}.\n   الإجراء المقترح: ${b.a}.\n   مؤشر النجاح: ${b.k}.${pn?`\n   دعم الأقران: زيارة تبادلية مع ${pn} لتميّزه في هذا المجال.`:''}\n`});
 t+=`\nسأكون سعيدًا بمناقشة هذه الملاحظات معك${v.followUp?`، وموعد المتابعة المقترح ${fmt(v.followUp)}`:''}.`;
 return t;
}

/* ============ أدوات Microsoft: Excel (xlsx حقيقي) + CSV + ICS + روابط Outlook/Teams ============ */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){const en=new TextEncoder(),parts=[],cen=[];let off=0;
 for(const f of files){const name=en.encode(f.name),data=typeof f.data==='string'?en.encode(f.data):f.data,crc=crc32(data);
  const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,0,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);h.setUint16(28,0,true);
  parts.push(new Uint8Array(h.buffer),name,data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
  cen.push(new Uint8Array(c.buffer),name);off+=30+name.length+data.length}
 const cs=cen.reduce((s,x)=>s+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
 const all=[...parts,...cen,new Uint8Array(e.buffer)],out=new Uint8Array(all.reduce((s,x)=>s+x.length,0));let p=0;for(const x of all){out.set(x,p);p+=x.length}return out}
const xe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,''); // eslint-disable-line no-control-regex -- محارف ممنوعة في XML
function xlsx(sheets){
 const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const sx=sh=>{const w=sh.rows[0].map((_,i)=>Math.min(60,Math.max(10,...sh.rows.map(r=>String(r[i]??'').length+2))));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${NS}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${sh.rows.map((r,ri)=>`<row r="${ri+1}">${r.map(c=>typeof c==='number'&&isFinite(c)?`<c${ri?'':' s="1"'}><v>${c}</v></c>`:`<c t="inlineStr"${ri?'':' s="1"'}><is><t xml:space="preserve">${xe(c)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`};
 const f=[{name:'[Content_Types].xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
  {name:'_rels/.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
  {name:'xl/workbook.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${NS}" xmlns:r="${R}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${xe(s.name.replace(/[[\]:*?/\\]/g,' ').slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
  {name:'xl/_rels/workbook.xml.rels',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`},
  {name:'xl/styles.xml',data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2638C9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`},
  ...sheets.map((s,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,data:sx(s)}))];
 return zip(f);
}
function workbookSheets(){
 const w=cw();
 return[
  {name:'المهام والمتابعات',rows:[['المهمة','النوع','المعلم','الموعد','الأولوية','الحالة','نسبة الإنجاز','عبء (1-5)','الملاحظات','المرفقات','آخر رد'],...S.tasks.flatMap(k=>Object.keys(k.st).map(tid=>{const a=k.st[tid];const r=k.replies.filter(x=>x.by===tid).pop();return[k.title,k.type,tn(tid),k.due,k.pri,late(k,tid)?'متأخرة':ST[a.s],a.p,+k.w,k.notes,k.att.map(x=>x.name+' '+x.url).join(' | '),r?r.text:'']}))]},
  {name:'الزيارات الصفية',rows:[['المعلم','التاريخ','الحصة','الشعبة','الموضوع','النوع','الحالة','المتوسط',...DOM,'اطلع المعلم','موعد المتابعة','تأمل المعلم'],...S.visits.slice().sort((a,b)=>a.date<b.date?-1:1).map(v=>[tn(v.tid),v.date,v.period,v.cls,v.unit,v.type,v.status==='done'?'منفذة':'مجدولة',v.scores?+vAvg(v).toFixed(2):'',...(v.scores||DOM.map(()=>'')),v.ack?'نعم':'لا',v.followUp||'',v.refl||''])]},
  {name:'توازن الأعباء',rows:[['المعلم','الحصص','نقاط المهام النشطة','نقاط اللجان','متابعات معلقة','المؤشر الكلي','نسبة الإنجاز'],...S.teachers.map(t=>{const l=loadOf(t.id);return[t.name,l.periods,l.tasks,l.committees,l.fu,l.total,Math.round(teacherDone(t.id))]})]},
  {name:'تقدم المنهج',rows:[['المعلم','الشعبة','الوحدة','المخطط حتى الأسبوع '+w,'المنفذ','الفجوة'],...S.teachers.flatMap(t=>t.sections.flatMap(([g,c])=>S.units.filter(u=>u.grade===g).map(u=>{const e=expectedOf(u,w),a=(S.progress[t.id+'|'+c]||{})[u.id]||0;return[t.name,c,u.name,e,a,e-a]})))]},
  {name:'تحليل المهارات',rows:[['الاختبار','الصف','المهارة','الشعبة','المعلم','متوسط الأداء %'],...S.assessments.flatMap(a=>a.skills.flatMap((sk,i)=>a.rows.map(r=>[a.title,a.grade,sk,r.cls,tn(r.tid),r.v[i]])))]}
 ];
}
const CSVQ=v=>{v=String(v??'');return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const toCSV=rows=>'\uFEFF'+rows.map(r=>r.map(CSVQ).join(',')).join('\r\n');
function parseCSV(text){text=text.replace(/^\uFEFF/,'');const first=text.split(/\r?\n/)[0]||'';const dl=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];const rows=[];let r=[],f='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===dl){r.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;r.push(f);rows.push(r);r=[];f=''}else f+=c}
 if(f!==''||r.length){r.push(f);rows.push(r)}return rows.filter(x=>x.some(c=>c.trim()!==''))}
function findTeacher(s){s=String(s||'').trim();if(!s)return null;const t=S.teachers.find(t=>t.email&&t.email.toLowerCase()===s.toLowerCase())||S.teachers.find(t=>t.name===s)||S.teachers.find(t=>t.name.replace('أ. ','').includes(s.replace('أ. ',''))||s.includes(t.name.replace('أ. ','')));return t?t.id:null}
function periodTime(v){const [h,m]=S.settings.dayStart.split(':').map(Number),st=h*60+m+(v.period-1)*(+S.settings.periodMin+5);const a=parseD(v.date);a.setHours(0,st,0,0);const b=new Date(a.getTime()+S.settings.periodMin*6e4);return[a,b]}
const icsDT=d=>d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+pad(d.getHours())+pad(d.getMinutes())+'00';
const icsE=s=>String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
function ics(list){return['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MathDept//Platform//AR','CALSCALE:GREGORIAN',...list.flatMap(v=>{const[a,b]=periodTime(v),t=T(v.tid);return['BEGIN:VEVENT','UID:'+v.id+'@mathdept','DTSTAMP:'+icsDT(new Date()),'DTSTART:'+icsDT(a),'DTEND:'+icsDT(b),'SUMMARY:'+icsE('زيارة صفية '+v.type+' — '+t.name),'LOCATION:'+icsE('الشعبة '+v.cls),'DESCRIPTION:'+icsE('الموضوع: '+v.unit+'\nالحصة: '+v.period),...(t.email?['ATTENDEE;CN='+icsE(t.name)+':mailto:'+t.email]:[]),'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:تذكير بالزيارة','END:VALARM','END:VEVENT']}),'END:VCALENDAR'].join('\r\n')}
const isoLocal=d=>ds(d)+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':00';
const outlookMail=(to,sub,body)=>'https://outlook.office.com/mail/deeplink/compose?to='+encodeURIComponent(to)+'&subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body.slice(0,1800));
const outlookCal=v=>{const[a,b]=periodTime(v),t=T(v.tid);return'https://outlook.office.com/calendar/deeplink/compose?subject='+encodeURIComponent('زيارة صفية — '+t.name)+'&startdt='+encodeURIComponent(isoLocal(a))+'&enddt='+encodeURIComponent(isoLocal(b))+'&location='+encodeURIComponent('الشعبة '+v.cls)+'&to='+encodeURIComponent(t.email||'')+'&body='+encodeURIComponent('الموضوع: '+v.unit)};
const teamsChat=(emails,msg)=>'https://teams.microsoft.com/l/chat/0/0?users='+encodeURIComponent(emails)+'&message='+encodeURIComponent(msg.slice(0,900));
const teamsMeet=v=>{const[,b]=periodTime(v),a2=new Date(b.getTime()+24*36e5),c=new Date(a2.getTime()+20*6e4),t=T(v.tid);return'https://teams.microsoft.com/l/meeting/new?subject='+encodeURIComponent('لقاء ما بعد الزيارة — '+t.name)+'&attendees='+encodeURIComponent(t.email||'')+'&startTime='+encodeURIComponent(isoLocal(a2))+'&endTime='+encodeURIComponent(isoLocal(c))+'&content='+encodeURIComponent('مناقشة ملاحظات زيارة '+v.date)};
async function saveFile(name,data){
 try{if(window.claude&&window.claude.use){const d=await window.claude.use('downloads');if(d){await d.save({filename:name,data});toast('تم حفظ '+name);return true}}}
 catch(e){if(e&&e.code==='declined'){toast('أُلغي الحفظ');return false}if(e&&e.code==='rejected_extension'){toast('هذه الصيغة لا تُحفظ هنا، استخدم «نسخ»');return false}}
 try{const b=data instanceof Blob?data:new Blob([data]);const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast('بدأ تنزيل '+name);return true}catch(e){toast('تعذّر التنزيل في هذا العرض');return false}}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('نُسخ النص — الصقه في Teams أو Outlook')}catch(e){const ta=$('#shareTA');if(ta){ta.focus();ta.select();toast('حدِّد النص وانسخه يدويًا (Ctrl+C)')}else toast('تعذّر النسخ')}}

/* ============ الملخص التنفيذي «نبض القسم» ============ */
function pulse(){
 const A=assignments(),done=A.filter(x=>x.a.s==='done').length,lt=A.filter(x=>late(x.k,x.tid)).length,td=today();
 const vd=S.visits.filter(v=>v.status==='done').length,up=S.visits.filter(v=>v.status==='planned'&&v.date>=td&&diff(v.date,td)<=7);
 const gaps=S.teachers.map(t=>({t,g:teacherGap(t.id)})).sort((a,b)=>b.g-a.g),gapAvg=avg(gaps.map(x=>Math.max(0,x.g)));
 const L=S.teachers.map(t=>({t,v:loadOf(t.id).total})).sort((a,b)=>b.v-a.v);
 const low=lowSkills(),al=alerts();
 return{done,total:A.length,rate:done+lt?done/(done+lt)*100:100,all:A.length?done/A.length*100:0,lt,vd,up,gaps,gapAvg,L,low,al,fair:fairness(),week:cw()};
}
function pulseText(){const p=pulse();return`نبض قسم الرياضيات — الأسبوع ${p.week} من ${S.settings.weeks} (${fmt(today())})
• الالتزام بالمواعيد: ${pct(p.rate)} من التكليفات المستحقة أُنجز، والمتأخر ${p.lt} (إجمالي المنجز ${p.done} من ${p.total})
• الزيارات الصفية: ${p.vd} منفذة هذا الفصل، و${p.up.length} مجدولة خلال 7 أيام${p.up.length?': '+p.up.map(v=>tnShort(v.tid)+' '+fmt(v.date)).join('، '):''}
• المنهج: متوسط الفجوة عن الخطة الزمنية ${pct(p.gapAvg)}، والأكثر حاجة للدعم: ${p.gaps[0].t.name} (${pct(p.gaps[0].g)})
• مهارات تحتاج معالجة سريعة: ${p.low.length?p.low.slice(0,3).map(x=>x.sk+' '+pct(x.m)).join('، '):'لا يوجد'}
• عدالة توزيع الأعباء: ${p.fair}% — الأعلى عبئًا: ${p.L[0].t.name}، والأقل: ${p.L[p.L.length-1].t.name}

أولويات الأسبوع:
${p.al.slice(0,4).map((a,i)=>`${i+1}. ${a.t}`).join('\n')||'لا توجد أولويات حرجة.'}`}
function adaptiveCard(){const p=pulse();return{type:'AdaptiveCard',$schema:'http://adaptivecards.io/schemas/adaptive-card.json',version:'1.4',rtl:true,body:[{type:'TextBlock',size:'Large',weight:'Bolder',text:'نبض قسم الرياضيات — الأسبوع '+p.week,wrap:true},{type:'FactSet',facts:[{title:'الالتزام بالمواعيد',value:pct(p.rate)},{title:'المتأخر',value:String(p.lt)},{title:'زيارات خلال 7 أيام',value:String(p.up.length)},{title:'فجوة المنهج',value:pct(p.gapAvg)},{title:'عدالة الأعباء',value:p.fair+'%'}]},{type:'TextBlock',weight:'Bolder',text:'أولويات الأسبوع',wrap:true},...p.al.slice(0,4).map(a=>({type:'TextBlock',text:'• '+a.t,wrap:true}))]}}

/* ============ تذكيرات يومية لكل معلم (تستخدمها خدمة التذكيرات في Teams) ============ */
function teacherDigest(tid){const td=today(),t2=addD(td,2);
 const mine=assignments().filter(x=>x.tid===tid&&x.a.s!=='done');
 const row=x=>({id:x.k.id,title:x.k.title,due:x.k.due});
 return{tid,name:tn(tid),email:(T(tid)||{}).email||'',
  overdue:mine.filter(x=>x.k.due<td).sort((a,b)=>a.k.due<b.k.due?-1:1).map(row),
  soon:mine.filter(x=>x.k.due>=td&&x.k.due<=t2).sort((a,b)=>a.k.due<b.k.due?-1:1).map(row),
  visits:S.visits.filter(v=>v.tid===tid&&v.status==='planned'&&v.date>=td&&v.date<=t2).map(v=>({id:v.id,date:v.date,period:v.period,cls:v.cls})),
  unread:S.visits.filter(v=>v.tid===tid&&v.status==='done'&&!v.ack).map(v=>({id:v.id,date:v.date}))}}
function digestText(d){const p=[];
 if(d.overdue.length)p.push(`${d.overdue.length} متأخرة (أقدمها «${d.overdue[0].title}»)`);
 if(d.soon.length)p.push(`${d.soon.length} مستحقة خلال يومين${d.overdue.length?'':` (أقربها «${d.soon[0].title}» ${fmt(d.soon[0].due)})`}`);
 if(d.visits.length)p.push(`زيارة صفية ${fmt(d.visits[0].date)} الحصة ${d.visits[0].period} للشعبة ${d.visits[0].cls}`);
 if(d.unread.length)p.push(`ملاحظات زيارة ${fmt(d.unread[0].date)} بانتظار اطلاعك`);
 return p.length?'لديك: '+p.join('، ')+'.':''}
function digestTarget(d){const k=d.overdue[0]||d.soon[0];if(k)return'task:'+k.id;const v=d.visits[0]||d.unread[0];return v?'visit:'+v.id:''}
function leadDigest(){const p=pulse(),h=p.al.filter(a=>a.l==='h');return{text:`نبض اليوم: الالتزام ${pct(p.rate)}، المتأخر ${p.lt}، زيارات خلال 7 أيام ${p.up.length}${h.length?'. أولوية: '+h[0].t:''}.`,high:h.length}}

/* ============ النوافذ ============ */
function modal(title,body,btns){$('#dlgT').textContent=title;$('#dlgB').innerHTML=body;$('#dlgF').innerHTML=(btns||[]).map(b=>`<button class="btn ${b.c||''}" data-act="${b.act}" ${b.id?`data-id="${esc(b.id)}"`:''}>${esc(b.l)}</button>`).join('')+'<span class="sp"></span><button class="btn" data-act="close">إلغاء</button>';const d=$('#dlg');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}}
const closeM=()=>{const d=$('#dlg');try{d.close()}catch(e){d.removeAttribute('open')}};
let SHARE={};
function shareDlg(title,text,o){SHARE=Object.assign({text},o||{});
 modal(title,`<textarea id="shareTA" readonly style="min-height:260px">${esc(text)}</textarea>
 <p class="note">${o&&o.hint?esc(o.hint):'انسخ النص والصقه في محادثة Teams أو رسالة Outlook. الروابط تفتح Outlook على الويب أو Teams مباشرة.'}</p>
 ${live()&&o&&o.emails!=null?`<label class="f" for="shareTo">المستلمون (افصل بفاصلة)</label><input type="text" id="shareTo" value="${esc(o.emails)}" dir="ltr">`:''}
 <div class="row">${o&&o.emails!=null?`<a class="btn" href="${esc(outlookMail(o.emails,o.subject||title,text))}" target="_blank" rel="noopener">رسالة Outlook</a><a class="btn" href="${esc(teamsChat(o.emails,text))}" target="_blank" rel="noopener">محادثة Teams</a>`:''}</div>`,
 [...(live()&&o&&o.emails!=null?[{l:'إرسال الآن من Outlook',act:'mailNow',c:'pri'}]:[]),{l:'نسخ',act:'copyShare',c:live()&&o&&o.emails!=null?'':'pri'},...(o&&o.file?[{l:'تنزيل '+o.file,act:'dlShare'}]:[])])}

/* ============ حالة الاتصال ============ */
const CONN={local:['',''],connecting:['جارٍ الاتصال بـ Microsoft 365…',''],signedout:['غير مسجّل الدخول','w'],pending:['تغييرات بانتظار الحفظ',''],syncing:['جارٍ الحفظ في SharePoint…',''],synced:['متزامن مع SharePoint','g'],error:['تعذّر الحفظ: إعادة المحاولة','r']};
function connUI(){const el=$('#conn');if(!el||!B)return;const st=B.state,c=CONN[st]||['',''];if(!c[0]){el.innerHTML=!GATE&&UI.demo&&!B.configured()?'<button class="conn w" data-act="exitDemo" title="العودة إلى صفحة الدخول">عرض تجريبي · خروج</button>':'';return}
 el.innerHTML=`<button class="conn ${c[1]}" data-act="${st==='error'?'syncNow':st==='signedout'?'signIn':'refreshNow'}" title="${esc(B.error||'')}">${esc(c[0])}</button>${B.me?`<span class="who">${esc(B.me.name||B.me.email)}</span>`:''}`}

/* ============ بوابة الدخول (المرحلة 4) ============ */
let GATE=null,JOIN=null;
const IK='mathdept.intent',AK='mathdept.autosignin';
const ss={get:k=>{try{return sessionStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(e){}}};
function gateOn(g){GATE=g;document.body.classList.add('gated');renderGate()}
function gateOff(){GATE=null;document.body.classList.remove('gated')}
function renderGate(){$('#tabs').innerHTML='';$('#hdSub').textContent='بوابة الدخول';connUI();$('#main').innerHTML=GATE==='setup'?vSetup():GATE==='join'?vJoin():vWelcome();window.scrollTo(0,0)}
const cpRow=t=>`<div class="cp"><code dir="ltr">${esc(t)}</code><button class="btn sm" data-act="copyTxt" data-id="${esc(t)}">نسخ</button></div>`;
function cfgSnippet(){const c=B.cfg();return`window.MD_CONFIG = {\n  clientId: '${c.clientId}',\n  tenantId: '${c.tenantId}',\n  siteUrl: '${c.siteUrl}',\n  channelLink: '${c.channelLink||''}',\n  teamsAppId: '${c.teamsAppId||''}'\n};`}
function shareCard(){return`<h3>رابط انضمام المعلمين</h3><p>أرسله للمعلمين عبر Teams أو البريد: يربط جهاز المعلم بالمنصة ثم يطلب منه الدخول بحساب المدرسة. لا يحتوي أي سر، ولا يمنح صلاحية لمن ليس في قائمة القسم.</p>${cpRow(B.joinLink())}
 <p class="note">ليصبح الربط تلقائيًا للجميع دون رابط: الصق ما يلي في الملف <code dir="ltr">public/math-department/config.js</code> في المستودع على GitHub، ويُعاد النشر تلقائيًا.</p><pre class="sum" dir="ltr">${esc(cfgSnippet())}</pre><button class="btn sm" data-act="copyTxt" data-id="${esc(cfgSnippet())}">نسخ الإعدادات</button>`}
function vWelcome(){const cf=B.configured();
 return`<div class="gate"><h2>مرحبًا بك في منصة قسم الرياضيات</h2>
 <p class="lead">${cf?'ادخل بحساب المدرسة في Microsoft 365. تتعرّف المنصة على دورك من قائمة معلمي القسم: لوحة القسم للمعلم الأول، ومساحة خاصة لكل معلم لا يراها زملاؤه.':'المنصة لم تُربط بعد بحساب المدرسة في Microsoft 365. يربطها المعلم الأول مرة واحدة مع مسؤول التقنية، ثم يرسل للمعلمين رابط انضمام.'}</p>
 <div class="doors">
  <div class="card door"><h3>المعلم الأول</h3><p>نبض القسم، والتكليفات وحالتها لكل معلم، والزيارات الصفية، وتقدم المنهج، وتوازن الأعباء، والتقارير.</p>
   ${cf?'<button class="btn pri" data-act="signIn" data-id="lead">دخول المعلم الأول</button>':'<a class="btn pri" href="#setup">ربط المنصة بحساب المدرسة</a>'}</div>
  <div class="card door"><h3>المعلم</h3><p>تكليفاتك ومواعيدها، وزياراتك وملاحظاتها التطويرية، وتقدمك في المنهج، والرد على المعلم الأول وإرفاق الملفات.</p>
   ${cf?'<button class="btn pri" data-act="signIn" data-id="teacher">دخول المعلم</button>':'<p class="note">افتح «رابط الانضمام» الذي يرسله لك المعلم الأول عبر Teams أو البريد، ثم ادخل بحساب المدرسة.</p>'}</div>
 </div>
 ${cf?'<p class="note">الدخول بحساب المدرسة نفسه في الحالتين؛ الدور تحدده قائمة القسم في SharePoint لا الزر.</p>':''}
 <div class="row" style="margin-top:18px"><button class="btn" data-act="demo">جرّب العرض التجريبي</button>${cf?'<a class="btn" href="#setup">إعدادات الربط</a>':''}</div>
 <p class="note">العرض التجريبي ببيانات نموذجية تُحفظ على هذا الجهاز فقط، للاطلاع على المنصة قبل تشغيلها.</p></div>`}
function vSetup(){const c=B.cfg(),base=B.appBase(),ok=B.configured(),https=location.protocol==='https:';
 return`<div class="gate"><h2>ربط المنصة بحساب المدرسة</h2><p class="lead">يقوم به المعلم الأول مع مسؤول تقنية المعلومات مرة واحدة (نحو 15 دقيقة). بعدها يدخل الجميع بحسابات المدرسة، وتُحفظ البيانات في موقع القسم على SharePoint بصلاحياته.</p>
 ${https?'':'<p class="note" role="alert">افتح هذه الصفحة من رابط المنصة المنشور (https) حتى تظهر عناوين إعادة التوجيه الصحيحة.</p>'}
 <div class="card step"><h3>1. تسجيل التطبيق في Microsoft Entra (مسؤول التقنية)</h3><ol>
  <li>في <a href="https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" target="_blank" rel="noopener">Entra admin center ← App registrations</a>: تسجيل جديد باسم «منصة قسم الرياضيات»، لحسابات هذه المدرسة فقط.</li>
  <li>Authentication ← Add a platform ← <b>Single-page application</b>، وأضف عناوين إعادة التوجيه الثلاثة (الثالث لتبويب Teams):${cpRow(base)}${cpRow(base+'index.html')}${cpRow('brk-multihub://'+location.host)}</li>
  <li>API permissions ← Microsoft Graph ← <b>Delegated</b>: ${['User.Read','Sites.ReadWrite.All','Mail.Send','Calendars.ReadWrite','ChannelMessage.Send'].map(x=>`<code dir="ltr">${x}</code>`).join('، ')}، ثم <b>Grant admin consent</b>.</li>
  <li>انسخ <b>Application (client) ID</b> و<b>Directory (tenant) ID</b> إلى الخطوة 3.</li></ol></div>
 <div class="card step"><h3>2. تهيئة موقع القسم في SharePoint</h3><ol>
  <li>استخدم موقع فريق «قسم الرياضيات» في Teams (القناة ← الملفات ← فتح في SharePoint) وانسخ رابطه.</li>
  <li>جهّز ملف المعلمين على نموذج <code dir="ltr">tools/math-department/teachers.sample.csv</code>: المعرّف، الاسم، البريد المدرسي، الحصص، الشعب، اللجان.</li>
  <li>يشغّل مسؤول التقنية سكربت التهيئة من المستودع (PowerShell 7 مع PnP.PowerShell) فينشئ القوائم وصلاحياتها:${cpRow(`./Provision-MathDept.ps1 -SiteUrl ${c.siteUrl||'https://<school>.sharepoint.com/sites/MathDept'} -ClientId ${c.clientId||'<client-id>'} -LeadEmail <بريد المعلم الأول> -TeachersCsv teachers.csv`)}</li></ol></div>
 <div class="card step"><h3>3. أدخل القيم وادخل</h3><div class="grid2">
  <div><label class="f" for="cId">معرّف التطبيق (Application (client) ID)</label><input type="text" id="cId" dir="ltr" value="${esc(c.clientId)}" placeholder="00000000-0000-0000-0000-000000000000"></div>
  <div><label class="f" for="cTen">المستأجر (Directory (tenant) ID أو النطاق)</label><input type="text" id="cTen" dir="ltr" value="${esc(c.tenantId)}" placeholder="school.onmicrosoft.com"></div>
  <div><label class="f" for="cSite">رابط موقع القسم في SharePoint</label><input type="url" id="cSite" dir="ltr" value="${esc(c.siteUrl)}" placeholder="https://school.sharepoint.com/sites/MathDept"></div>
  <div><label class="f" for="cApp">معرّف تطبيق Teams (اختياري، المرحلة 3)</label><input type="text" id="cApp" dir="ltr" value="${esc(c.teamsAppId||'')}"></div></div>
  <div class="row" style="margin-top:10px"><button class="btn pri" data-act="saveConn" data-id="signin">حفظ ثم الدخول بحساب المدرسة</button>${ok?'<button class="btn" data-act="disconnect">مسح إعدادات الربط من هذا الجهاز</button>':''}</div></div>
 ${ok?`<div class="card step">${shareCard().replace('<h3>','<h3>4. ')}</div>`:''}
 <div class="row" style="margin-top:14px"><a class="btn" href="#">العودة إلى صفحة الدخول</a></div></div>`}
function vJoin(){
 if(JOIN.invalid)return`<div class="gate"><h2>رابط الانضمام غير صالح</h2><p class="lead">قد يكون الرابط ناقصًا أو معدّلًا. اطلب من المعلم الأول رابطًا جديدًا.</p><button class="btn" data-act="joinNo">متابعة</button></div>`;
 const u=new URL(JOIN.siteUrl);
 return`<div class="gate"><h2>الانضمام إلى منصة قسم الرياضيات</h2><p class="lead">هذا الرابط يربط هذا الجهاز بموقع القسم، ثم تدخل بحساب المدرسة في Microsoft 365.</p>
 <div class="card"><p>موقع القسم: <b dir="ltr">${esc(u.hostname+u.pathname)}</b><br>المؤسسة: <b dir="ltr">${esc(JOIN.tenantId)}</b></p>
 <p class="note">تابع فقط إذا وصلك الرابط من المعلم الأول في مدرستك. لن يُطلب منك إلا الدخول بحساب المدرسة على صفحة Microsoft الرسمية.</p>
 <div class="row"><button class="btn pri" data-act="joinOk">متابعة والدخول بحساب المدرسة</button><button class="btn" data-act="joinNo">إلغاء</button></div></div></div>`}

/* ============ العرض ============ */
const LEADV=[['pulse','نبض القسم'],['tasks','المهام والمتابعات'],['visits','الزيارات الصفية'],['curriculum','تقدم المنهج'],['results','تحليل النتائج'],['load','توازن الأعباء'],['share','التقارير وMicrosoft'],['settings','الإعدادات']];
function route(){const h=location.hash.slice(1);if(UI.role!=='lead')return'me';return LEADV.some(v=>v[0]===h)?h:'pulse'}
function render(){
 if(GATE){renderGate();return}
 const rs=$('#roleSel');
 if(live()&&!B.isLead){rs.innerHTML=`<option value="${esc(B.myTid)}">${esc(tn(B.myTid))}</option>`;rs.disabled=true}
 else{rs.disabled=false;rs.innerHTML=`<option value="lead">${esc(S.settings.lead)}</option>`+S.teachers.map(t=>`<option value="${t.id}">${esc(t.name)} (${live()?'معاينة':'معلم'})</option>`).join('')}
 rs.value=UI.role;connUI();
 $('#hdSub').textContent=S.settings.school+' — الأسبوع '+cw()+' من '+S.settings.weeks;
 const v=route();
 $('#tabs').innerHTML=UI.role==='lead'?LEADV.map(([k,l])=>`<a href="#${k}" class="${k===v?'on':''}">${l}</a>`).join(''):`<a class="on" href="#me-tasks">مساحتي</a><a href="#me-visits">زياراتي</a><a href="#me-curr">منهجي</a><a href="#me-news">المستجدات والموارد</a>`;
 if(UI.role==='lead'&&!S.teachers.length&&v!=='settings'){$('#main').innerHTML=`<h2>لا يوجد معلمون في القسم بعد</h2><p class="lead">${live()?'شغّل سكربت التهيئة بملف المعلمين، أو ارفع بيانات المرحلة 1 من الإعدادات.':'أضف المعلمين أو أعد تعيين البيانات النموذجية من الإعدادات.'}</p><a class="btn pri" href="#settings">فتح الإعدادات</a>`;return}
 const V={pulse:vPulse,tasks:vTasks,visits:vVisits,curriculum:vCurr,results:vResults,load:vLoad,share:vShare,settings:vSettings,me:vMe}[v];
 $('#main').innerHTML=V();
}
const bar=(v,cls,mark)=>`<div class="bar"><i class="${cls||''}" style="width:${clamp(v,0,100)}%"></i>${mark!=null?`<u style="inset-inline-start:${clamp(mark,0,100)}%"></u>`:''}</div>`;
const pill=s=>`<span class="pill p-${s}">${stLabel(s)}</span>`;

function vPulse(){
 const p=pulse(),maxL=Math.max(...p.L.map(x=>x.v)),mL=avg(p.L.map(x=>x.v));
 const finding=p.lt?`أنجز القسم ${pct(p.rate)} من المستحق في موعده، و${p.lt} تكليفات متأخرة تحتاج تدخلك هذا الأسبوع`:`القسم ملتزم بكل المواعيد المستحقة دون أي تأخير`;
 return`<h2>${esc(finding)}</h2><p class="lead">قراءة تُحدَّث لحظيًا من سجل المتابعات: ما الذي يحتاج قرارك الآن، ومن يحتاج الدعم، وأين الفجوة في التعلم.</p>
 <div class="kpis">
  <div class="kpi key"><span>الالتزام بالمواعيد</span><b>${pct(p.rate)}</b><small>منجز ${p.done} من ${p.total} تكليفًا</small></div>
  <div class="kpi"><span>متأخرة</span><b style="color:var(--red)">${p.lt}</b><small>تكليفات تجاوزت موعدها</small></div>
  <div class="kpi"><span>زيارات قادمة</span><b>${p.up.length}</b><small>خلال 7 أيام · ${p.vd} منفذة</small></div>
  <div class="kpi"><span>فجوة المنهج</span><b>${pct(p.gapAvg)}</b><small>متوسط التأخر عن الخطة</small></div>
  <div class="kpi"><span>عدالة الأعباء</span><b>${p.fair}%</b><small>100% = توزيع متساوٍ تمامًا</small></div>
 </div>
 <h3>خريطة القسم</h3>
 <div class="tw"><table class="stack"><thead><tr><th>المعلم</th><th>العبء (الخط = متوسط القسم)</th><th>إنجاز تكليفاته</th><th>فجوة المنهج</th><th class="n">آخر زيارة</th><th class="n">تنبيهات</th></tr></thead><tbody>
 ${S.teachers.map(t=>{const l=loadOf(t.id).total,dn=teacherDone(t.id),g=teacherGap(t.id),lv=lastVisitDays(t.id),al=p.al.filter(a=>a.t.includes(t.name)).length;
 return`<tr><td><b>${esc(t.name)}</b></td><td><div class="meter">${bar(l/maxL*100,l>mL*1.25?'r':'',mL/maxL*100)}<em>${l} نقطة</em></div></td><td><div class="meter">${bar(dn,'g')}<em>${pct(dn)}</em></div></td><td><div class="meter">${bar(Math.max(0,g)*3,g>=15?'r':g>=10?'a':'')}<em>${g>0?pct(g):'مطابق'}</em></div></td><td class="n">${lv===null?'لا توجد':lv===0?'اليوم':lv+' يوم'}</td><td class="n">${al?`<span class="pill p-late">${al}</span>`:'<span class="pill p-done">0</span>'}</td></tr>`}).join('')}
 </tbody></table></div>
 <div class="grid2 sec">
  <div class="card"><h3>رادار الفجوات: ما يحتاج قرارك</h3><ul class="alerts">${p.al.slice(0,9).map(a=>`<li><span class="dot ${a.l}"></span><span>${esc(a.t)}</span><button class="btn sm" data-act="${a.act}" data-id="${esc(a.id)}">${esc(a.b)}</button></li>`).join('')||'<li class="empty">لا توجد فجوات حرجة</li>'}</ul>${p.al.length>9?`<p class="note">و${p.al.length-9} تنبيهات أقل أولوية.</p>`:''}</div>
  <div class="card"><h3>الملخص التنفيذي الأسبوعي</h3><pre class="sum">${esc(pulseText())}</pre>
   <div class="row"><button class="btn pri" data-act="sharePulse">مشاركة في Teams / Outlook</button><button class="btn" data-act="sendTeams">إرسال بطاقة Teams</button></div></div>
 </div>
 <div class="grid2 sec">
  <div class="card"><h3>المستجدات</h3><ul class="feed">${S.log.slice(0,8).map(l=>`<li>${esc(l.text)}<time>${esc(l.at)}</time></li>`).join('')}</ul></div>
  <div class="card"><h3>الأيام السبعة القادمة</h3><ul class="feed">${[...p.up.map(v=>({d:v.date,t:`زيارة ${v.type} — ${tn(v.tid)} · ${v.cls} · الحصة ${v.period}`})),...S.tasks.filter(k=>taskState(k)!=='done'&&k.due>=today()&&diff(k.due,today())<=7).map(k=>({d:k.due,t:`موعد تسليم: ${k.title}`}))].sort((a,b)=>a.d<b.d?-1:1).map(x=>`<li>${esc(x.t)}<time>${fmt(x.d)}</time></li>`).join('')||'<li class="empty">لا مواعيد</li>'}</ul></div>
 </div>`;
}

function vTasks(){
 let L=S.tasks.slice();const q=F.q.trim();
 if(q)L=L.filter(k=>(k.title+k.notes+k.type).includes(q));
 if(F.tid)L=L.filter(k=>k.st[F.tid]);
 if(F.type)L=L.filter(k=>k.type===F.type);
 if(F.state)L=L.filter(k=>taskState(k)===F.state);
 const o={late:0,new:1,doing:2,review:3,done:4};L.sort((a,b)=>o[taskState(a)]-o[taskState(b)]||(a.due<b.due?-1:1));
 return`<div class="row"><div><h2>سجل المهام والمتابعات</h2><p class="lead">كل تكليف بحالة مستقلة لكل معلم، فترى من أنجز ومن تأخر دون سؤال أحد.</p></div><span class="sp"></span><button class="btn pri" data-act="newTask">+ تكليف جديد</button></div>
 <div class="filters"><input type="search" id="fq" placeholder="بحث في المهام…" value="${esc(F.q)}" aria-label="بحث"><select id="ft" aria-label="المعلم"><option value="">كل المعلمين</option>${S.teachers.map(t=>`<option value="${t.id}" ${F.tid===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select><select id="fs" aria-label="الحالة"><option value="">كل الحالات</option>${['late','new','doing','review','done'].map(s=>`<option value="${s}" ${F.state===s?'selected':''}>${stLabel(s)}</option>`).join('')}</select><select id="fy" aria-label="النوع"><option value="">كل الأنواع</option>${TYPES.map(t=>`<option ${F.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
 <div class="tw"><table class="stack"><thead><tr><th>المهمة / المتابعة</th><th>المعلمون وحالة كلٍّ منهم</th><th>الموعد</th><th>الأولوية</th><th>الحالة</th><th>الإنجاز</th><th></th></tr></thead><tbody>
 ${L.map(k=>{const s=taskState(k);return`<tr><td><b>${esc(k.title)}</b><div class="note">${esc(k.type)}${k.att.length?' · مرفقات '+k.att.length:''}${k.replies.length?' · ردود '+k.replies.length:''}</div></td>
 <td><div class="chips">${Object.keys(k.st).map(tid=>`<span class="pill p-${late(k,tid)?'late':k.st[tid].s}" title="${esc(stLabel(late(k,tid)?'late':k.st[tid].s))}">${esc(tnShort(tid))}</span>`).join('')}</div></td>
 <td style="white-space:nowrap">${fmt(k.due)}</td><td class="pr-${esc(k.pri)}">${esc(k.pri)}</td><td>${pill(s)}</td><td><div class="meter">${bar(taskPct(k),s==='done'?'g':s==='late'?'r':'')}<em>${pct(taskPct(k))}</em></div></td>
 <td><button class="btn sm" data-act="openTask" data-id="${k.id}">فتح</button></td></tr>`}).join('')||'<tr><td colspan="7" class="empty">لا نتائج مطابقة</td></tr>'}
 </tbody></table></div>`;
}

function taskForm(k){
 k=k||{title:'',type:'مهمة',due:addD(today(),7),pri:'متوسط',w:2,notes:'',st:{}};const sel=Object.keys(k.st);
 return`<input type="hidden" id="tkId" value="${esc(k.id||'')}">
 <label class="f" for="tkTitle">عنوان التكليف</label><input type="text" id="tkTitle" value="${esc(k.title)}" placeholder="مثال: إعداد اختبار قصير لوحدة المتجهات">
 <div class="grid3"><div><label class="f" for="tkType">النوع</label><select id="tkType">${TYPES.map(t=>`<option ${t===k.type?'selected':''}>${t}</option>`).join('')}</select></div>
 <div><label class="f" for="tkDue">الموعد</label><input type="date" id="tkDue" value="${esc(k.due)}"></div>
 <div><label class="f" for="tkPri">الأولوية</label><select id="tkPri">${PRIS.map(p=>`<option ${p===k.pri?'selected':''}>${p}</option>`).join('')}</select></div></div>
 <label class="f" for="tkW">الجهد المتوقع (1 خفيف — 5 كبير): <b id="tkWv">${k.w}</b></label><input type="range" class="rng" id="tkW" min="1" max="5" value="${k.w}">
 <label class="f">إسناد إلى</label><div class="chips" id="tkAs">${S.teachers.map(t=>`<button type="button" class="chip ${sel.includes(t.id)?'on':''}" data-act="togChip" data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div>
 <div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-act="suggest">اقتراح الأنسب حسب توازن الأعباء</button><span class="note" id="sugOut"></span></div>
 <label class="f" for="tkNotes">ملاحظات وتوجيهات</label><textarea id="tkNotes">${esc(k.notes)}</textarea>`;
}
function readTaskForm(){const ids=[...document.querySelectorAll('#tkAs .chip.on')].map(b=>b.dataset.id);return{id:$('#tkId').value,title:$('#tkTitle').value.trim(),type:$('#tkType').value,due:$('#tkDue').value,pri:$('#tkPri').value,w:+$('#tkW').value,notes:$('#tkNotes').value.trim(),ids}}

function taskDetail(id){
 const k=S.tasks.find(x=>x.id===id);if(!k)return;const me=UI.role!=='lead'?UI.role:null;
 const rows=Object.keys(k.st).filter(t=>!me||t===me).map(tid=>{const a=k.st[tid];return`<div class="card" style="margin:8px 0"><div class="row"><b>${esc(tn(tid))}</b><span class="sp"></span>${pill(late(k,tid)?'late':a.s)}</div>
 <div class="seg" style="margin:8px 0">${Object.keys(ST).map(s=>`<button data-act="setSt" data-id="${k.id}|${tid}|${s}" class="${a.s===s?'on':''}">${ST[s]}</button>`).join('')}</div>
 <label class="f" for="pr-${tid}">نسبة الإنجاز: <b>${a.p}%</b></label><input type="range" class="rng" id="pr-${tid}" min="0" max="100" step="10" value="${a.p}" data-chg="setP" data-id="${k.id}|${tid}">
 <p class="note">آخر تحديث: ${esc(a.at)}</p></div>`}).join('');
 modal(k.title,`<div class="meta"><span>${esc(k.type)}</span><span>الموعد: ${fmt(k.due)}</span><span class="pr-${esc(k.pri)}">الأولوية: ${esc(k.pri)}</span><span>الجهد: ${k.w}/5</span></div>
 ${k.notes?`<p>${esc(k.notes)}</p>`:''}
 <h3 style="margin-top:14px">الحالة لكل معلم</h3>${rows}
 <h3 style="margin-top:14px">المرفقات (روابط OneDrive / SharePoint / Forms)</h3>
 ${k.att.map((a,i)=>`<div class="row"><a href="${esc(httpsOnly(a.url)||'#')}" target="_blank" rel="noopener">${esc(a.name)}</a><span class="note">${esc(a.url)}</span>${UI.role==='lead'?`<button class="btn sm danger" data-act="delAtt" data-id="${k.id}|${i}">حذف</button>`:''}</div>`).join('')||'<p class="note">لا مرفقات بعد.</p>'}
 <div class="grid2"><div><label class="f" for="atN">اسم المرفق</label><input type="text" id="atN" placeholder="مثال: خطة الوحدة المحدّثة"></div><div><label class="f" for="atU">رابط المشاركة (https)</label><input type="url" id="atU" placeholder="https://…sharepoint.com/…"></div></div>
 <button class="btn sm" style="margin-top:8px" data-act="addAtt" data-id="${k.id}">إرفاق الرابط</button>
 <h3 style="margin-top:14px">الردود والملاحظات</h3>
 ${k.replies.map(r=>`<div class="reply"><b>${esc(r.by==='lead'?S.settings.lead:tn(r.by))}</b> <span class="note">${esc(r.at)}</span><div>${esc(r.text)}</div></div>`).join('')||'<p class="note">لا ردود بعد.</p>'}
 <label class="f" for="rpT">ردّ أو ملاحظة</label><textarea id="rpT" style="min-height:70px" placeholder="اكتب ردك…"></textarea>`,
 [{l:'إرسال الرد',act:'addReply',id:k.id,c:'pri'},...(B&&B.deepLink('x')?[{l:'نسخ رابط Teams',act:'copyDeep',id:'task:'+k.id}]:[]),...(UI.role==='lead'?[{l:'تعديل التكليف',act:'editTask',id:k.id},{l:'تذكير عبر Teams/Outlook',act:'remindTask',id:k.id},{l:'حذف',act:'delTask',id:k.id,c:'danger'}]:[])]);
}

function vVisits(){
 const td=today(),up=S.visits.filter(v=>v.status==='planned').sort((a,b)=>a.date<b.date?-1:1),dn=S.visits.filter(v=>v.status==='done').sort((a,b)=>a.date>b.date?-1:1);
 const cov=S.teachers.map(t=>({t,n:S.visits.filter(v=>v.tid===t.id&&v.status==='done').length,d:lastVisitDays(t.id)}));
 return`<div class="row"><div><h2>الزيارات الصفية: دورة مغلقة من الجدولة إلى الأثر</h2><p class="lead">جدولة ← زيارة بأداة ملاحظة ← ملاحظات تطويرية مولّدة ← اطلاع المعلم وتأمله ← زيارة متابعة تقيس الأثر.</p></div><span class="sp"></span><button class="btn" data-act="icsAll">تصدير الجدول إلى Outlook (.ics)</button><button class="btn pri" data-act="newVisit">+ جدولة زيارة</button></div>
 <div class="kpis">${cov.map(c=>`<div class="kpi"><span>${esc(c.t.name)}</span><b>${c.n}</b><small>${c.d===null?'لم يُزر بعد':'آخر زيارة قبل '+c.d+' يوم'}</small></div>`).join('')}</div>
 <h3>الزيارات المجدولة</h3>
 <div class="tw"><table class="stack"><thead><tr><th>التاريخ</th><th>المعلم</th><th>الشعبة والحصة</th><th>الموضوع</th><th>النوع</th><th></th></tr></thead><tbody>
 ${up.map(v=>`<tr><td style="white-space:nowrap"><b>${fmt(v.date)}</b>${v.date<td?' <span class="pill p-late">فات موعدها</span>':''}</td><td>${esc(tn(v.tid))}</td><td>${esc(v.cls)} · الحصة ${v.period}</td><td>${esc(v.unit)}</td><td>${esc(v.type)}</td>
 <td><div class="row"><button class="btn sm pri" data-act="recordVisit" data-id="${v.id}">تسجيل الزيارة</button><a class="btn sm" href="${esc(outlookCal(v))}" target="_blank" rel="noopener">Outlook</a><button class="btn sm danger" data-act="delVisit" data-id="${v.id}">حذف</button></div></td></tr>`).join('')||'<tr><td colspan="6" class="empty">لا زيارات مجدولة</td></tr>'}
 </tbody></table></div>
 <h3 class="sec">الزيارات المنفذة</h3>
 <div class="tw"><table class="stack"><thead><tr><th>التاريخ</th><th>المعلم</th><th>الموضوع</th><th>مجالات الأداء</th><th class="n">المتوسط</th><th>الاطلاع</th><th></th></tr></thead><tbody>
 ${dn.map(v=>`<tr><td style="white-space:nowrap">${fmt(v.date)}</td><td>${esc(tn(v.tid))}<div class="note">${esc(v.type)} · ${esc(v.cls)}</div></td><td>${esc(v.unit)}</td><td><div class="mini" title="${esc(DOM.map((d,i)=>d+': '+v.scores[i]).join(' | '))}">${v.scores.map(s=>`<i style="height:${s*25}%;${s<=2?'background:var(--red)':''}"></i>`).join('')}</div></td><td class="n"><b>${vAvg(v).toFixed(1)}</b>/4</td>
 <td>${v.ack?'<span class="pill p-done">اطّلع</span>':'<span class="pill p-review">بانتظار</span>'}</td><td><div class="row"><button class="btn sm" data-act="viewVisit" data-id="${v.id}">الملاحظات</button><a class="btn sm" href="${esc(teamsMeet(v))}" target="_blank" rel="noopener">لقاء Teams</a></div></td></tr>`).join('')}
 </tbody></table></div>
 <p class="note">الأعمدة الصغيرة تمثل المجالات الستة بالترتيب: ${DOM.join('، ')}. الأحمر = 2 فأقل من 4.</p>`;
}
function visitForm(tid){const t=T(tid)||S.teachers[0];return`<div class="grid2"><div><label class="f" for="vT">المعلم</label><select id="vT" data-chg="vTeacher">${S.teachers.map(x=>`<option value="${x.id}" ${x.id===t.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
 <div><label class="f" for="vC">الشعبة</label><select id="vC">${t.sections.map(s=>`<option>${esc(s[1])}</option>`).join('')}</select></div>
 <div><label class="f" for="vD">التاريخ</label><input type="date" id="vD" value="${addD(today(),2)}"></div>
 <div><label class="f" for="vP">الحصة</label><select id="vP">${[1,2,3,4,5,6,7].map(n=>`<option>${n}</option>`).join('')}</select></div>
 <div><label class="f" for="vU">الوحدة / الموضوع</label><select id="vU">${S.units.filter(u=>u.grade===t.sections[0][0]).map(u=>`<option ${expectedOf(u,cw())>0&&expectedOf(u,cw())<100?'selected':''}>${esc(u.name)}</option>`).join('')}</select></div>
 <div><label class="f" for="vY">نوع الزيارة</label><select id="vY">${VTYPES.map(x=>`<option>${x}</option>`).join('')}</select></div></div>
 ${live()?'<label class="f"><input type="checkbox" id="vCal" checked> إرسال دعوة تقويم Outlook للمعلم مع تذكير قبل 30 دقيقة</label>':''}
 <p class="note">بعد الحفظ يمكنك إضافتها إلى تقويم Outlook بضغطة، وسترى الحصص المتاحة للمعلم في جدوله المدرسي.</p>`}
function recordForm(v){const sc=v.scores||[3,3,3,3,3,3];return`<p class="meta"><span>${esc(tn(v.tid))}</span><span>${esc(v.cls)} · الحصة ${v.period}</span><span>${esc(v.unit)}</span><span>${fmt(v.date)}</span></p>
 <h3>أداة الملاحظة الصفية (1 بحاجة إلى دعم — 4 متميز)</h3><div class="rub" id="rub">${DOM.map((d,i)=>`<span>${d}</span><span class="score" role="group" aria-label="${d}">${[1,2,3,4].map(n=>`<button type="button" data-act="score" data-id="${i}|${n}" class="${sc[i]===n?'on':''}">${n}</button>`).join('')}</span>`).join('')}</div>
 <label class="f" for="vFU">موعد زيارة المتابعة</label><input type="date" id="vFU" value="${esc(v.followUp||addD(today(),21))}">
 <div class="row" style="margin-top:12px"><button type="button" class="btn" data-act="genFb">توليد ملاحظات تطويرية بنّاءة</button><span class="note">تبرز 3 نقاط قوة وأولويتين فقط، مع إجراء ومؤشر نجاح وزميل داعم.</span></div>
 <label class="f" for="vFb">الملاحظات التطويرية (قابلة للتحرير)</label><textarea id="vFb" style="min-height:240px">${esc(v.feedback||'')}</textarea>`}

function vCurr(){
 const w=cw();
 return`<h2>تقدم المنهج مقابل الخطة الزمنية — الأسبوع ${w}</h2><p class="lead">كل خلية تقارن ما نُفّذ بما كان مخططًا حتى اليوم. يحدّث المعلم نسبه من مساحته، وتظهر الفجوة هنا مباشرة.</p>
 ${['10','11','12'].map(g=>{const us=S.units.filter(u=>u.grade===g),secs=S.teachers.flatMap(t=>t.sections.filter(s=>s[0]===g).map(s=>({t,c:s[1]})));
 return`<h3 class="sec">الصف ${g==='10'?'العاشر':g==='11'?'الحادي عشر':'الثاني عشر'}</h3><div class="tw"><table class="heat"><thead><tr><th>الشعبة</th>${us.map(u=>`<th title="الأسابيع ${u.start}–${u.end}">${esc(u.name)}<div class="note">مخطط ${expectedOf(u,w)}%</div></th>`).join('')}<th class="n">الفجوة</th></tr></thead><tbody>
 ${secs.map(({t,c})=>{const p=S.progress[t.id+'|'+c]||{},sp=secPacing(t.id,c,g);return`<tr><td style="white-space:nowrap"><b>${esc(c)}</b><div class="note">${esc(tnShort(t.id))}</div></td>${us.map(u=>{const e=expectedOf(u,w),a=p[u.id]||0,d=e-a;const bg=e===0&&a===0?'transparent':d>=20?'var(--red2)':d>=8?'var(--amber2)':'var(--green2)';const col=d>=20?'var(--red)':d>=8?'var(--amber)':'var(--green)';return`<td class="h" style="background:${bg};color:${e===0&&a===0?'var(--mute)':col}">${e===0&&a===0?'—':a+'%'}</td>`}).join('')}<td class="n"><b style="color:${sp.gap>=15?'var(--red)':sp.gap>=8?'var(--amber)':'var(--green)'}">${sp.gap>0?Math.round(sp.gap)+'%':'لا فجوة'}</b></td></tr>`}).join('')}
 </tbody></table></div>`}).join('')}
 <p class="note">الأخضر: متوافق أو متقدم. الأصفر: تأخر 8–19%. الأحمر: تأخر 20% فأكثر ويستحق خطة تعويض.</p>`;
}

function vResults(){
 const a=S.assessments.find(x=>x.id===AID)||S.assessments[0];if(!a)return`<h2>تحليل النتائج</h2><p class="empty">لا توجد اختبارات بعد. استورد ملف CSV من Excel أو Microsoft Forms.</p><button class="btn pri" data-act="importRes">استيراد نتائج CSV</button>`;
 const sk=a.skills.map((s,i)=>({s,i,m:avg(a.rows.map(r=>r.v[i]))}));const worst=sk.slice().sort((x,y)=>x.m-y.m)[0];
 const cell=v=>`background:${v<50?'var(--red2)':v<60?'var(--amber2)':v<75?'var(--blue2)':'var(--green2)'};color:${v<50?'var(--red)':v<60?'var(--amber)':v<75?'var(--blue)':'var(--green)'}`;
 return`<div class="row"><div><h2>«${esc(worst.s)}» أضعف مهارة بمتوسط ${pct(worst.m)}</h2><p class="lead">تحليل فني على مستوى المهارة والشعبة، لا على مستوى الدرجة الكلية: يكشف أين يتعثر التعلم ومن يحتاج الدعم.</p></div><span class="sp"></span><button class="btn" data-act="importRes">استيراد نتائج (CSV من Excel/Forms)</button></div>
 <div class="chips" style="margin-bottom:12px">${S.assessments.map(x=>`<button class="chip ${x.id===a.id?'on':''}" data-act="pickA" data-id="${x.id}">${esc(x.title)}</button>`).join('')}</div>
 <div class="tw"><table class="heat"><thead><tr><th>المهارة</th>${a.rows.map(r=>`<th>${esc(r.cls)}<div class="note">${esc(tnShort(r.tid))}</div></th>`).join('')}<th class="n">المتوسط</th><th></th></tr></thead><tbody>
 ${sk.map(x=>`<tr><td><b>${esc(x.s)}</b></td>${a.rows.map(r=>`<td class="h" style="${cell(r.v[x.i])}">${r.v[x.i]}</td>`).join('')}<td class="n"><b>${pct(x.m)}</b></td><td>${x.m<60?`<button class="btn sm pri" data-act="remediate" data-id="${a.id}|${x.i}">إطلاق خطة علاجية</button>`:'<span class="note">لا يتطلب</span>'}</td></tr>`).join('')}
 </tbody></table></div>
 <p class="note">الأحمر أقل من 50% · الأصفر 50–59% (معالجة سريعة) · الأزرق 60–74% · الأخضر 75% فأكثر. «إطلاق خطة علاجية» ينشئ تكليفًا مسندًا لمعلمي الشعب الأضعف فقط، بموعد أسبوع.</p>
 <div class="grid2 sec"><div class="card"><h3>قراءة سريعة</h3><ul class="feed">${a.rows.map(r=>({r,m:avg(r.v)})).sort((x,y)=>x.m-y.m).map(x=>`<li>الشعبة ${esc(x.r.cls)} (${esc(tnShort(x.r.tid))}): متوسط ${pct(x.m)}، أضعف مهارة «${esc(a.skills[x.r.v.indexOf(Math.min(...x.r.v))])}»</li>`).join('')}</ul></div>
 <div class="card"><h3>المهارة الأقوى</h3><p>«${esc(sk.slice().sort((x,y)=>y.m-x.m)[0].s)}» بمتوسط ${pct(Math.max(...sk.map(x=>x.m)))}. يُقترح توثيق الممارسة الناجحة فيها ومشاركتها في اجتماع القسم.</p></div></div>`;
}

function vLoad(){
 const L=S.teachers.map(t=>({t,l:loadOf(t.id)})),mx=Math.max(...L.map(x=>x.l.total)),m=avg(L.map(x=>x.l.total)),f=fairness();
 const hi=L.slice().sort((a,b)=>b.l.total-a.l.total)[0],lo=L.slice().sort((a,b)=>a.l.total-b.l.total)[0];
 return`<h2>عدالة التوزيع ${f}%: ${esc(hi.t.name)} يحمل ${Math.round(hi.l.total/lo.l.total*10)/10} ضعف عبء ${esc(lo.t.name)}</h2>
 <p class="lead">المؤشر = الحصص الأسبوعية + (جهد كل تكليف نشط × 2) + (كل لجنة × 3) + متابعات زيارات معلقة. يحسب «مؤشر العدالة» من معامل جيني: 100% توزيع متساوٍ تمامًا.</p>
 <div class="card">${L.map(x=>{const l=x.l,W=v=>v/mx*100;return`<div style="margin:12px 0"><div class="row"><b>${esc(x.t.name)}</b><span class="sp"></span><span class="note">${l.total} نقطة${l.total>m*1.25?' · <b style="color:var(--red)">فوق المتوسط بوضوح</b>':l.total<m*.8?' · <b style="color:var(--green)">سعة متاحة</b>':''}</span></div>
 <div class="bar" style="height:18px;display:flex">${[['periods',''],['tasks','a'],['committees','r'],['fu','g']].map(([k,c])=>`<i class="${c}" style="width:${W(l[k])}%;border-radius:0"></i>`).join('')}<u style="inset-inline-start:${m/mx*100}%"></u></div></div>`}).join('')}
 <p class="note">الأزرق: الحصص · البرتقالي: التكليفات النشطة · الأحمر: اللجان · الأخضر: متابعات معلقة · الخط الأسود: متوسط القسم (${Math.round(m)} نقطة).</p></div>
 <div class="tw sec"><table class="stack"><thead><tr><th>المعلم</th><th class="n">الحصص</th><th class="n">التكليفات</th><th>اللجان</th><th class="n">الإجمالي</th><th class="n">الإنجاز</th></tr></thead><tbody>
 ${L.map(x=>`<tr><td>${esc(x.t.name)}</td><td class="n">${x.l.periods}</td><td class="n">${x.l.tasks}</td><td>${esc(x.t.committees.join('، ')||'—')}</td><td class="n"><b>${x.l.total}</b></td><td class="n">${pct(teacherDone(x.t.id))}</td></tr>`).join('')}</tbody></table></div>
 <p class="note">عند إنشاء أي تكليف، يقترح زر «اقتراح الأنسب» المعلمين الأقل عبئًا ممن يدرّسون الصف المعني، فيتوزع العبء تلقائيًا دون تحيّز.</p>`;
}

function vShare(){
 return`<h2>التقارير والتكامل مع Microsoft 365</h2><p class="lead">كل ما في المنصة يخرج إلى أدوات مايكروسوفت التي يستخدمها القسم يوميًا، ويعود منها، دون إعادة إدخال.</p>
 <div class="grid3">
  <div class="card"><h3>Excel / OneDrive</h3><p>مصنف .xlsx حقيقي من خمس أوراق باتجاه عربي: المهام، الزيارات، الأعباء، المنهج، المهارات. يُفتح في Excel وExcel للويب من OneDrive.</p><button class="btn pri" data-act="xlsx">تصدير مصنف Excel</button></div>
  <div class="card"><h3>Microsoft Forms ← المنصة</h3><p>صدّر ردود Forms إلى Excel، احفظها CSV UTF-8، ثم استوردها: تكليفات جديدة أو نتائج مهارات.</p><div class="row"><button class="btn" data-act="importTasks">استيراد تكليفات</button><button class="btn" data-act="importRes">استيراد نتائج</button></div><div class="row" style="margin-top:8px"><button class="btn sm" data-act="tplTasks">قالب التكليفات</button><button class="btn sm" data-act="tplRes">قالب النتائج</button></div></div>
  <div class="card"><h3>Outlook — التقويم</h3><p>ملف .ics لكل الزيارات المجدولة مع تنبيه قبل 30 دقيقة ودعوة المعلم، أو زر Outlook بجوار كل زيارة.</p><button class="btn" data-act="icsAll">تصدير الزيارات (.ics)</button></div>
  <div class="card"><h3>Teams — نبض القسم</h3><p>الملخص الأسبوعي كنص جاهز، أو بطاقة Adaptive Card تُرسل إلى قناة القسم عبر Workflows.</p><div class="row"><button class="btn pri" data-act="sharePulse">نص الملخص</button><button class="btn" data-act="cardJson">بطاقة JSON</button><button class="btn" data-act="sendTeams">إرسال للقناة</button></div></div>
  <div class="card"><h3>تقرير فردي للمعلم</h3><label class="f" for="repT">المعلم</label><select id="repT">${S.teachers.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><div class="row" style="margin-top:10px"><button class="btn" data-act="teacherReport">توليد التقرير</button></div></div>
  <div class="card"><h3>نسخة احتياطية</h3><p>ملف JSON بكل بيانات القسم. احفظه في مجلد OneDrive المتزامن لتنقله بين الأجهزة.</p><div class="row"><button class="btn" data-act="backup">حفظ نسخة</button><button class="btn" data-act="restore">استعادة</button></div></div>
 </div>
 <div class="card sec"><h3>تقرير القسم الدوري (لإدارة المدرسة)</h3><pre class="sum">${esc(deptReport())}</pre><button class="btn pri" data-act="shareDept">مشاركة التقرير</button></div>`;
}
function deptReport(){const p=pulse(),vs=S.visits.filter(v=>v.scores);const dm=DOM.map((d,i)=>({d,m:avg(vs.map(v=>v.scores[i]))})).sort((a,b)=>a.m-b.m);
 return`تقرير قسم الرياضيات — ${S.settings.school} — حتى الأسبوع ${p.week}
أولًا: المتابعة والتكليفات: ${p.total} تكليفًا فرديًا، المنجز ${p.done} (${pct(p.all)})، الالتزام بالمواعيد ${pct(p.rate)}، المتأخر ${p.lt}.
ثانيًا: الإشراف الصفي: ${p.vd} زيارة منفذة. أقوى المجالات على مستوى القسم: ${dm[dm.length-1].d} (${dm[dm.length-1].m.toFixed(1)}/4)، وأولوية التنمية المهنية: ${dm[0].d} (${dm[0].m.toFixed(1)}/4).
ثالثًا: المنهج: متوسط الفجوة عن الخطة الزمنية ${pct(p.gapAvg)}.
رابعًا: التحصيل: ${p.low.length} مهارة دون 60%، أبرزها ${p.low.slice(0,2).map(x=>'«'+x.sk+'» ('+pct(x.m)+')').join(' و')||'—'}، وأُطلقت لها خطط علاجية.
خامسًا: الأعباء: مؤشر عدالة التوزيع ${p.fair}%.
التوصية: تخصيص لقاء القسم القادم لـ«${dm[0].d}» بحصة نموذجية وزيارات تبادلية.`}
function teacherReportText(tid){const t=T(tid),a=assignments().filter(x=>x.tid===tid),vs=S.visits.filter(v=>v.tid===tid&&v.scores),l=loadOf(tid),m=avg(S.teachers.map(x=>loadOf(x.id).total));
 return`تقرير متابعة — ${t.name}
• التكليفات: ${a.length}، المنجز ${a.filter(x=>x.a.s==='done').length}، المتأخر ${a.filter(x=>late(x.k,tid)).length}.
• الزيارات المنفذة: ${vs.length}${vs.length?`، متوسط الأداء ${avg(vs.map(vAvg)).toFixed(1)}/4، آخرها ${fmt(vs.map(v=>v.date).sort().pop())}`:''}.
• المنهج: ${t.sections.map(([g,c])=>{const s=secPacing(tid,c,g);return c+' منفذ '+pct(s.a)+' مقابل مخطط '+pct(s.e)}).join('؛ ')}.
• العبء: ${l.total} نقطة مقابل متوسط القسم ${Math.round(m)}.
• المطلوب حاليًا: ${a.filter(x=>x.a.s!=='done').map(x=>x.k.title+' ('+fmt(x.k.due)+')').join('؛ ')||'لا شيء'}.`}

function connCard(){if(!B)return'';const c=B.cfg();
 if(live())return`<div class="card" style="margin-bottom:18px"><h3>متصل بـ Microsoft 365</h3><p>${esc(B.me.name)} · <span dir="ltr">${esc(B.me.email)}</span> · ${B.isLead?'المعلم الأول':'معلم'}<br><span class="note" dir="ltr">${esc(c.siteUrl)}</span></p>
  <p class="note">الحالة: ${esc((CONN[B.state]||[''])[0])}${B.error?' — '+esc(B.error):''}. تُحدَّث البيانات تلقائيًا كل 90 ثانية.</p>
  <label class="f" for="cCh">رابط قناة Teams لنشر «نبض القسم» (اختياري)</label><input type="url" id="cCh" dir="ltr" value="${esc(c.channelLink)}" placeholder="https://teams.microsoft.com/l/channel/…">
  <div class="row" style="margin-top:10px"><button class="btn" data-act="saveChannel">حفظ رابط القناة</button><button class="btn" data-act="refreshNow">تحديث الآن</button><button class="btn" data-act="migrate">رفع بيانات المرحلة 1</button>${B.inTeams?'':'<button class="btn" data-act="signOut">تسجيل الخروج</button>'}</div></div>${B.isLead?`<div class="card" style="margin-bottom:18px">${shareCard()}</div>`:''}`;
 return`<div class="card" style="margin-bottom:18px"><h3>الاتصال بـ Microsoft 365 (المرحلة 2)</h3><p>عند الاتصال تُحفظ البيانات في قوائم SharePoint الخاصة بالقسم، ويدخل كل معلم بحساب المدرسة ليرى مساحته من جهازه. تتطلب تسجيل التطبيق في Entra ID وتشغيل سكربت التهيئة مرة واحدة (انظر دليل المرحلة 2).</p>
  <div class="grid2"><div><label class="f" for="cId">معرّف التطبيق (Client ID)</label><input type="text" id="cId" dir="ltr" value="${esc(c.clientId)}"></div><div><label class="f" for="cTen">المستأجر (Tenant ID أو النطاق)</label><input type="text" id="cTen" dir="ltr" value="${esc(c.tenantId)}"></div>
  <div><label class="f" for="cSite">رابط موقع SharePoint للقسم</label><input type="url" id="cSite" dir="ltr" value="${esc(c.siteUrl)}" placeholder="https://contoso.sharepoint.com/sites/MathDept"></div><div><label class="f" for="cCh">رابط قناة Teams (اختياري)</label><input type="url" id="cCh" dir="ltr" value="${esc(c.channelLink)}"></div></div>
  <p class="note">الطريقة الأسهل: <a href="#" data-act="openSetup">معالج الربط خطوة بخطوة</a>.</p><div class="row" style="margin-top:10px"><button class="btn pri" data-act="saveConn" data-id="signin">حفظ والاتصال</button>${B.configured()?'<button class="btn" data-act="disconnect">مسح إعدادات الاتصال</button>':''}</div>
  <p class="note">${/^https?:$/.test(location.protocol)?'':'تنبيه: الاتصال يتطلب فتح المنصة من رابط https منشور، لا من ملف محلي.'}</p></div>`}
function vSettings(){const s=S.settings;return`<h2>الإعدادات</h2><p class="lead">بيانات القسم والفصل الدراسي وربط Microsoft 365.</p>${connCard()}
 <div class="card"><div class="grid2">
 <div><label class="f" for="sSchool">اسم المدرسة</label><input type="text" id="sSchool" value="${esc(s.school)}"></div>
 <div><label class="f" for="sLead">صفة المستخدم الرئيسي</label><input type="text" id="sLead" value="${esc(s.lead)}"></div>
 <div><label class="f" for="sStart">بداية الفصل الدراسي</label><input type="date" id="sStart" value="${esc(s.termStart)}"></div>
 <div><label class="f" for="sWeeks">عدد أسابيع الفصل</label><input type="number" id="sWeeks" min="8" max="24" value="${s.weeks}"></div>
 <div><label class="f" for="sDay">بداية الحصة الأولى</label><input type="text" id="sDay" value="${esc(s.dayStart)}"></div>
 <div><label class="f" for="sPer">مدة الحصة بالدقائق</label><input type="number" id="sPer" value="${s.periodMin}"></div>
 <div><label class="f" for="sMail">بريد المعلم الأول</label><input type="email" id="sMail" value="${esc(s.leadEmail)}"></div>
 <div><label class="f" for="sHook">رابط Workflow لقناة Teams</label><input type="url" id="sHook" value="${esc(s.webhook)}" placeholder="https://…logic.azure.com/…"></div></div>
 <p class="note">رابط القناة: في Teams افتح القناة ← Workflows ← «Post to a channel when a webhook request is received» وانسخ الرابط هنا.</p>
 <button class="btn pri" data-act="saveSettings">حفظ الإعدادات</button></div>
 <h3 class="sec">المعلمون</h3><div class="tw"><table class="stack"><thead><tr><th>الاسم</th><th>البريد</th><th class="n">الحصص</th><th>الشعب</th><th>اللجان</th></tr></thead><tbody>${S.teachers.map(t=>`<tr><td><input type="text" value="${esc(t.name)}" data-chg="tEdit" data-id="${t.id}|name" aria-label="الاسم"></td><td>${live()?`<span dir="ltr">${esc(t.email)}</span>`:`<input type="email" value="${esc(t.email)}" data-chg="tEdit" data-id="${t.id}|email" aria-label="البريد">`}</td><td class="n"><input type="number" value="${t.periods}" data-chg="tEdit" data-id="${t.id}|periods" aria-label="الحصص" style="width:80px"></td><td>${esc(t.sections.map(s=>s[1]).join('، '))}</td><td><input type="text" value="${esc(t.committees.join('، '))}" data-chg="tEdit" data-id="${t.id}|committees" aria-label="اللجان"></td></tr>`).join('')}</tbody></table></div>
 ${live()?'<p class="note">البريد وصلاحيات المعلمين وإضافة معلم جديد تُدار من ملف المعلمين وسكربت التهيئة، لأنها تحدد صلاحيات SharePoint.</p>':'<div class="card sec"><h3>البيانات</h3><p>البيانات محفوظة في هذا المتصفح فقط. البيانات الحالية نموذجية لأسماء افتراضية بغرض العرض.</p><button class="btn danger" data-act="askReset">إعادة تعيين البيانات النموذجية</button></div>'}`}

function vMe(){
 const tid=UI.role,t=T(tid);if(!t){UI.role='lead';return vPulse()}
 const a=assignments().filter(x=>x.tid===tid),open=a.filter(x=>x.a.s!=='done').sort((x,y)=>x.k.due<y.k.due?-1:1),lt=open.filter(x=>late(x.k,tid));
 const vs=S.visits.filter(v=>v.tid===tid).sort((x,y)=>x.date>y.date?-1:1),next=vs.filter(v=>v.status==='planned').pop();
 const l=loadOf(tid).total,m=live()&&!B.isLead&&S.pub?S.pub.loadAvg:avg(S.teachers.map(x=>loadOf(x.id).total)),w=cw();
 return`<h2 id="me-tasks">مرحبًا ${esc(t.name)}، لديك ${open.length} تكليفات مفتوحة${lt.length?`، منها ${lt.length} متأخرة`:''}</h2>
 <p class="lead">كل ما يخصك من القسم في مكان واحد: ماذا عليك، متى، ولماذا، وما الملاحظات المطلوبة منك.</p>${preview()?'<p class="card" style="border-color:var(--amber)"><b>معاينة للقراءة فقط:</b> هكذا يرى المعلم مساحته. التحديثات تتم من حسابه هو.</p>':''}
 <div class="kpis"><div class="kpi key"><span>نسبة إنجازي</span><b>${pct(teacherDone(tid))}</b><small>${a.length-open.length} من ${a.length}</small></div><div class="kpi"><span>متأخرة</span><b style="color:var(--red)">${lt.length}</b></div><div class="kpi"><span>زيارتي القادمة</span><b style="font-size:22px">${next?fmt(next.date):'لا توجد'}</b><small>${next?esc(next.cls+' · الحصة '+next.period):''}</small></div><div class="kpi"><span>عبئي مقابل القسم</span><b>${l}</b><small>متوسط القسم ${Math.round(m)} نقطة</small></div></div>
 <div class="grid2">${open.map(x=>{const k=x.k,L=late(k,tid);return`<div class="tcard ${L?'late':''}"><div class="row"><b>${esc(k.title)}</b><span class="sp"></span>${pill(L?'late':x.a.s)}</div>
 <div class="meta"><span>${esc(k.type)}</span><span>${L?`<b style="color:var(--red)">تأخر ${diff(today(),k.due)} يوم</b>`:'باقٍ '+diff(k.due,today())+' يوم · '+fmt(k.due)}</span><span class="pr-${esc(k.pri)}">${esc(k.pri)}</span></div>
 ${k.notes?`<div class="note">${esc(k.notes)}</div>`:''}
 <div class="seg">${Object.keys(ST).map(s=>`<button data-act="setSt" data-id="${k.id}|${tid}|${s}" class="${x.a.s===s?'on':''}">${ST[s]}</button>`).join('')}</div>
 <div class="meter">${bar(x.a.p,L?'r':'')}<em>${x.a.p}%</em></div>
 <div class="row"><button class="btn sm" data-act="openTask" data-id="${k.id}">ردّ / إرفاق رابط</button>${k.att.length?`<span class="note">مرفقات: ${k.att.length}</span>`:''}${k.replies.length?`<span class="note">ردود: ${k.replies.length}</span>`:''}</div></div>`}).join('')||'<p class="empty">لا تكليفات مفتوحة. أحسنت!</p>'}</div>
 ${a.length-open.length?`<details class="sec"><summary>التكليفات المنجزة (${a.length-open.length})</summary><ul class="feed">${a.filter(x=>x.a.s==='done').map(x=>`<li>${esc(x.k.title)}<time>${esc(x.a.at)}</time></li>`).join('')}</ul></details>`:''}
 <h2 class="sec" id="me-visits" style="font-size:26px">زياراتي الصفية وملاحظاتي التطويرية</h2>
 ${vs.map(v=>`<div class="card" style="margin:10px 0"><div class="row"><b>${fmt(v.date)} · ${esc(v.cls)} · ${esc(v.unit)}</b><span class="sp"></span><span class="pill ${v.status==='done'?'p-done':'p-doing'}">${v.status==='done'?'منفذة':'مجدولة'} · ${esc(v.type)}</span></div>
 ${v.status==='done'?`<div class="rub" style="margin:10px 0">${DOM.map((d,i)=>`<span class="note">${d}</span><span class="meter" style="width:160px">${bar(v.scores[i]*25,v.scores[i]<=2?'r':'')}<em>${v.scores[i]}/4</em></span>`).join('')}</div>
 <details ${v.ack?'':'open'}><summary>الملاحظات التطويرية</summary><pre class="sum">${esc(v.feedback)}</pre></details>
 ${v.ack?`<p class="note">✓ اطّلعت على الملاحظات${v.refl?' — تأملي: '+esc(v.refl):''}</p>`:`<label class="f" for="rf-${v.id}">تأملي وخطتي للتحسين</label><textarea id="rf-${v.id}" style="min-height:70px" placeholder="ما الذي سأجرّبه في الحصص القادمة؟"></textarea><button class="btn pri" style="margin-top:8px" data-act="ack" data-id="${v.id}">اطّلعت على الملاحظات وأرسلت تأملي</button>`}`:`<p class="note">الحصة ${v.period}. سيُضاف التقييم والملاحظات هنا بعد الزيارة.</p>`}</div>`).join('')||'<p class="empty">لا زيارات بعد.</p>'}
 <h2 class="sec" id="me-curr" style="font-size:26px">تقدمي في المنهج — الأسبوع ${w}</h2>
 <div class="grid2">${t.sections.map(([g,c])=>{const p=S.progress[tid+'|'+c]||{},sp=secPacing(tid,c,g);return`<div class="card"><div class="row"><h3 style="margin:0">الشعبة ${esc(c)}</h3><span class="sp"></span><span class="note">منفذ ${pct(sp.a)} · مخطط ${pct(sp.e)}</span></div>${S.units.filter(u=>u.grade===g).map(u=>{const e=expectedOf(u,w),v=p[u.id]||0;return`<label class="f" for="pg-${c}-${u.id}">${esc(u.name)} — <b>${v}%</b> <span class="note">(المخطط ${e}%)</span></label><input type="range" class="rng" id="pg-${c}-${u.id}" min="0" max="100" step="5" value="${v}" data-chg="setProg" data-id="${tid}|${c}|${u.id}">`}).join('')}</div>`}).join('')}</div>
 <h2 class="sec" id="me-news" style="font-size:26px">المستجدات والموارد</h2>
 <div class="grid2"><div class="card"><h3>إعلانات القسم</h3><ul class="feed">${S.ann.slice().sort((a,b)=>(b.pin-a.pin)||(a.at<b.at?1:-1)).map(n=>`<li>${n.pin?'<b>مثبّت:</b> ':''}${esc(n.text)}<time>${esc(n.at)}</time></li>`).join('')}</ul></div>
 <div class="card"><h3>الموارد المشتركة</h3><ul class="feed">${S.res.map(r=>`<li><a href="${esc(httpsOnly(r.url)||'#')}" target="_blank" rel="noopener">${esc(r.title)}</a> <span class="pill">${esc(r.cat)}</span></li>`).join('')}</ul></div></div>`;
}

/* ============ الإجراءات ============ */
let REC=null,IMPORT=null,MIG=null;
const ACT={
 close:closeM,
 go:d=>{location.hash=d.id},
 newTask:()=>modal('تكليف جديد',taskForm(),[{l:'حفظ التكليف',act:'saveTask',c:'pri'}]),
 editTask:d=>modal('تعديل التكليف',taskForm(S.tasks.find(k=>k.id===d.id)),[{l:'حفظ',act:'saveTask',c:'pri'}]),
 togChip:(d,b)=>b.classList.toggle('on'),
 suggest:()=>{const ty=$('#tkType').value,ttl=$('#tkTitle').value;const g=(ttl.match(/العاشر|الحادي عشر|الثاني عشر/)||[])[0];const gm={'العاشر':'10','الحادي عشر':'11','الثاني عشر':'12'}[g];
  const c=S.teachers.filter(t=>!gm||t.sections.some(s=>s[0]===gm)).map(t=>({t,v:loadOf(t.id).total})).sort((a,b)=>a.v-b.v).slice(0,ty==='لجنة'?1:2);
  document.querySelectorAll('#tkAs .chip').forEach(b=>b.classList.toggle('on',c.some(x=>x.t.id===b.dataset.id)));
  $('#sugOut').textContent='اقتُرح: '+c.map(x=>x.t.name+' ('+x.v+' نقطة)').join('، ')+(gm?' ممن يدرّسون الصف المعني':'')},
 saveTask:()=>{const f=readTaskForm();if(!f.title){toast('اكتب عنوان التكليف');return}if(!f.ids.length){toast('اختر معلمًا واحدًا على الأقل');return}
  let k=S.tasks.find(x=>x.id===f.id);const at=nowStamp();
  if(!k){k={id:uid('k'),created:today(),st:{},att:[],replies:[]};S.tasks.unshift(k);logIt(`أُسند تكليف «${f.title}» إلى ${f.ids.map(tnShort).join('، ')}`)}else logIt(`عُدّل التكليف «${f.title}»`);
  Object.assign(k,{title:f.title,type:f.type,due:f.due||today(),pri:f.pri,w:f.w,notes:f.notes});
  const st={};f.ids.forEach(id=>st[id]=k.st[id]||{s:'new',p:0,at});k.st=st;save();closeM();render();toast('حُفظ التكليف')},
 openTask:d=>taskDetail(d.id),
 setSt:d=>{const[id,tid,s]=d.id.split('|'),k=S.tasks.find(x=>x.id===id);const a=k.st[tid];a.s=s;if(s==='done')a.p=100;else if(s==='new')a.p=0;else if(s==='review'&&a.p<90)a.p=90;else if(s==='doing'&&(a.p===0||a.p===100))a.p=30;a.at=nowStamp();a.ts=Date.now();logIt(`${tn(tid)} حدّث «${k.title}» إلى ${ST[s]}`);save();if($('#dlg').open)taskDetail(id);render()},
 addReply:d=>{const t=$('#rpT').value.trim();if(!t){toast('اكتب الرد أولًا');return}const k=S.tasks.find(x=>x.id===d.id);k.replies.push({by:UI.role,at:nowStamp(),text:t});logIt(`${UI.role==='lead'?S.settings.lead:tn(UI.role)} ردّ على «${k.title}»`);save();taskDetail(d.id);render()},
 addAtt:d=>{const n=$('#atN').value.trim(),u=$('#atU').value.trim();if(!httpsOnly(u)){toast('أدخل رابطًا يبدأ بـ https');return}const k=S.tasks.find(x=>x.id===d.id);k.att.push({id:uid('f'),by:UI.role,name:n||'مرفق',url:u});logIt(`أُرفق «${n||'مرفق'}» إلى «${k.title}»`);save();taskDetail(d.id);render()},
 delAtt:d=>{const[id,i]=d.id.split('|'),k=S.tasks.find(x=>x.id===id);const f=k.att[+i];if(f&&f.by&&f.by!=='lead'&&f.id)(k.hidden=k.hidden||[]).push(f.id);k.att.splice(+i,1);save();taskDetail(id);render()},
 delTask:d=>modal('حذف التكليف؟','<p>سيُحذف التكليف وجميع الردود عليه نهائيًا.</p>',[{l:'تأكيد الحذف',act:'delTaskOk',id:d.id,c:'danger'}]),
 delTaskOk:d=>{S.tasks=S.tasks.filter(k=>k.id!==d.id);save();closeM();render();toast('حُذف')},
 remindTask:d=>{const k=S.tasks.find(x=>x.id===d.id);const pend=Object.keys(k.st).filter(t=>k.st[t].s!=='done');const txt=`تذكير ودّي: «${k.title}» — الموعد ${fmt(k.due)}.\nالحالة الحالية: ${pend.map(t=>tn(t)+' ('+ST[k.st[t].s]+'، '+k.st[t].p+'%)').join('، ')||'منجزة'}\nيمكن تحديث الحالة وإرفاق الرابط من منصة القسم.`;shareDlg('تذكير بالتكليف',txt,{emails:pend.map(t=>T(t).email).filter(Boolean).join(','),subject:'تذكير: '+k.title})},
 newVisit:d=>{modal('جدولة زيارة صفية',visitForm(d&&d.id&&T(d.id)?d.id:null),[{l:'حفظ الزيارة',act:'saveVisit',c:'pri'}])},
 saveVisit:()=>{const v={id:uid('v'),tid:$('#vT').value,cls:$('#vC').value,date:$('#vD').value||today(),period:+$('#vP').value,unit:$('#vU').value,type:$('#vY').value,status:'planned',scores:null,feedback:'',ack:false,refl:'',followUp:''};const cal=live()&&$('#vCal')&&$('#vCal').checked;S.visits.push(v);logIt(`جُدولت زيارة ${v.type} لـ${tn(v.tid)} يوم ${fmt(v.date)}`);save();closeM();if(location.hash!=='#visits')location.hash='visits';else render();
  modal('تمت الجدولة',`<p>زيارة ${esc(tn(v.tid))} يوم ${fmt(v.date)}، الحصة ${v.period}.</p><div class="row"><a class="btn pri" href="${esc(outlookCal(v))}" target="_blank" rel="noopener">إضافة إلى تقويم Outlook</a></div>`,[{l:'تنزيل .ics',act:'icsOne',id:v.id}]);
  if(cal){const[a,b]=periodTime(v),t=T(v.tid);B.createEvent({subject:'زيارة صفية '+v.type+' — '+t.name,start:isoLocal(a),end:isoLocal(b),location:'الشعبة '+v.cls,email:t.email,name:t.name,body:'الموضوع: '+v.unit+' — الحصة '+v.period}).then(id=>{v.evId=id;save();toast('أُرسلت دعوة التقويم إلى '+t.name)}).catch(e=>toast('تعذّر إنشاء حدث التقويم: '+e.message))}},
 recordVisit:d=>{const v=S.visits.find(x=>x.id===d.id);REC={id:v.id,scores:(v.scores||[3,3,3,3,3,3]).slice()};modal('تسجيل الزيارة الصفية',recordForm(v),[{l:'حفظ واعتماد الزيارة',act:'saveRec',c:'pri'}])},
 viewVisit:d=>{const v=S.visits.find(x=>x.id===d.id);REC={id:v.id,scores:v.scores.slice()};modal('ملاحظات الزيارة — '+tn(v.tid),recordForm(v)+(v.refl?`<div class="reply"><b>تأمل المعلم</b><div>${esc(v.refl)}</div></div>`:''),[{l:'حفظ التعديلات',act:'saveRec',c:'pri'},{l:'مشاركة مع المعلم',act:'shareFb',id:v.id}])},
 score:(d,b)=>{const[i,n]=d.id.split('|').map(Number);REC.scores[i]=n;b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))},
 genFb:()=>{const v=S.visits.find(x=>x.id===REC.id);const tmp=Object.assign({},v,{scores:REC.scores,followUp:$('#vFU').value});$('#vFb').value=genFeedback(tmp);toast('وُلّدت الملاحظات — راجعها وعدّلها كما تشاء')},
 saveRec:()=>{const v=S.visits.find(x=>x.id===REC.id);const first=v.status!=='done';v.scores=REC.scores.slice();v.followUp=$('#vFU').value;v.feedback=$('#vFb').value.trim()||genFeedback(Object.assign({},v));v.status='done';if(first){if(v.date>today())v.date=today();v.ack=false;logIt(`سُجّلت زيارة ${tn(v.tid)} (متوسط ${vAvg(v).toFixed(1)}/4) بانتظار اطلاعه`)}save();closeM();render();toast('حُفظت الزيارة وأصبحت ظاهرة للمعلم')},
 shareFb:d=>{const v=S.visits.find(x=>x.id===d.id);shareDlg('مشاركة الملاحظات',v.feedback,{emails:T(v.tid).email||'',subject:'ملاحظات الزيارة الصفية '+v.date})},
 delVisit:d=>{const v=S.visits.find(x=>x.id===d.id);if(v&&v.evId&&live())B.deleteEvent(v.evId).catch(()=>toast('حُذفت الزيارة، لكن تعذّر إلغاء حدث التقويم'));S.visits=S.visits.filter(x=>x.id!==d.id);save();render()},
 nudge:d=>{const v=S.visits.find(x=>x.id===d.id);shareDlg('تذكير بالاطلاع',`أخي ${tn(v.tid)}، ملاحظات زيارة ${fmt(v.date)} متاحة في مساحتك على منصة القسم. أرجو الاطلاع عليها وكتابة تأملك القصير. شكرًا لك.`,{emails:T(v.tid).email||'',subject:'ملاحظات الزيارة الصفية'})},
 ack:d=>{const v=S.visits.find(x=>x.id===d.id);v.ack=true;v.refl=($('#rf-'+v.id)||{}).value||'';logIt(`${tn(v.tid)} اطّلع على ملاحظات زيارة ${fmt(v.date)}`);save();render();toast('شكرًا، وصل تأملك للمعلم الأول')},
 icsAll:()=>{const L=S.visits.filter(v=>v.status==='planned');shareDlg('الزيارات المجدولة لـ Outlook',ics(L),{file:'زيارات-القسم.ics',hint:'نزّل الملف وافتحه بـ Outlook، أو انسخ النص واحفظه بامتداد ics. يضيف '+L.length+' زيارات مع تنبيه قبل 30 دقيقة.'})},
 icsOne:d=>{saveFile('زيارة.ics',ics(S.visits.filter(v=>v.id===d.id))).then(ok=>{if(!ok)ACT.icsAll()})},
 pickA:d=>{AID=d.id;render()},
 remediate:d=>{const[aid,i]=d.id.split('|');const a=S.assessments.find(x=>x.id===aid),sk=a.skills[+i];const weak=a.rows.filter(r=>r.v[+i]<60);const ids=[...new Set((weak.length?weak:a.rows).map(r=>r.tid))];
  if(S.tasks.some(k=>k.type==='خطة علاجية'&&k.title.includes(sk))){toast('توجد خطة علاجية لهذه المهارة بالفعل');location.hash='tasks';return}
  const at=nowStamp();S.tasks.unshift({id:uid('k'),title:`خطة علاجية لمهارة «${sk}»`,type:'خطة علاجية',due:addD(today(),7),pri:avg(a.rows.map(r=>r.v[+i]))<50?'عاجل':'عالٍ',w:3,notes:`مصدرها: ${a.title}. الشعب المعنية: ${weak.map(r=>r.cls+' ('+r.v[+i]+'%)').join('، ')}. المطلوب: تشخيص الخطأ الشائع، ورقة عمل متدرجة، وإعادة قياس قصيرة خلال أسبوعين.`,created:today(),st:Object.fromEntries(ids.map(id=>[id,{s:'new',p:0,at}])),att:[],replies:[]});
  logIt(`أُطلقت خطة علاجية لمهارة «${sk}» لـ${ids.map(tnShort).join('، ')}`);save();toast('أُنشئ تكليف الخطة العلاجية');location.hash='tasks';render()},
 xlsx:()=>saveFile('متابعات-قسم-الرياضيات-'+today()+'.xlsx',new Blob([xlsx(workbookSheets())],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),
 tplTasks:()=>saveFile('قالب-التكليفات.csv',toCSV([['العنوان','النوع','المعلم (الاسم أو البريد)','الموعد (YYYY-MM-DD)','الأولوية','الجهد 1-5','الملاحظات'],['إعداد ورقة عمل للمتجهات','مهمة','سعيد البلوشي',addD(today(),7),'متوسط','2','ورقة متدرجة من 3 مستويات']])),
 tplRes:()=>saveFile('قالب-النتائج.csv',toCSV([['الاختبار','الصف','الشعبة','المعلم','المهارة','النسبة'],['اختبار قصير — المتجهات','11','11/1','سعيد البلوشي','جمع المتجهات','68'],['اختبار قصير — المتجهات','11','11/1','سعيد البلوشي','الضرب القياسي','54']])),
 importTasks:()=>{IMPORT='tasks';$('#fileIn').accept='.csv,.txt';$('#fileIn').click()},
 importRes:()=>{IMPORT='res';$('#fileIn').accept='.csv,.txt';$('#fileIn').click()},
 restore:()=>{if(live()){toast('في وضع SharePoint استخدم «رفع بيانات المرحلة 1» بدل الاستعادة');return}IMPORT='json';$('#fileIn').accept='.json';$('#fileIn').click()},
 backup:()=>saveFile('نسخة-قسم-الرياضيات-'+today()+'.json',JSON.stringify(S,null,1)),
 sharePulse:()=>shareDlg('نبض القسم الأسبوعي',pulseText(),{emails:S.teachers.map(t=>t.email).filter(Boolean).join(','),subject:'نبض قسم الرياضيات — الأسبوع '+cw()}),
 shareDept:()=>shareDlg('تقرير القسم',deptReport(),{emails:'',subject:'تقرير قسم الرياضيات'}),
 cardJson:()=>shareDlg('بطاقة Adaptive Card',JSON.stringify(adaptiveCard(),null,2),{file:'بطاقة-نبض-القسم.json',hint:'الصقها في Power Automate أو أرسلها عبر Workflow القناة.'}),
 sendTeams:async()=>{if(live()&&B.hasChannel){try{await B.postChannel(adaptiveCard());toast('نُشرت بطاقة نبض القسم في قناة Teams')}catch(e){toast('تعذّر النشر في القناة: '+e.message)}return}const u=httpsOnly(S.settings.webhook);if(!u){toast('أضف رابط Workflow القناة من الإعدادات أولًا');location.hash='settings';return}
  try{const r=await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'message',attachments:[{contentType:'application/vnd.microsoft.card.adaptive',content:adaptiveCard()}]})});toast(r.ok||r.status===202?'أُرسلت البطاقة إلى قناة Teams':'رفض Teams الطلب ('+r.status+')')}catch(e){shareDlg('تعذّر الإرسال المباشر','لم يسمح هذا العرض بالاتصال بـ Teams. انسخ البطاقة التالية وأرسلها من Power Automate، أو افتح المنصة من ملفها المحلي:\n\n'+JSON.stringify(adaptiveCard(),null,2),{})}},
 teacherReport:()=>{const tid=$('#repT').value;shareDlg('تقرير '+tn(tid),teacherReportText(tid),{emails:T(tid).email||'',subject:'تقرير متابعة — '+tn(tid)})},
 copyShare:()=>copy(SHARE.text),
 copyDeep:d=>copy(B.deepLink(d.id)),
 mailNow:async(d,b)=>{const to=($('#shareTo')||{}).value||SHARE.emails;b.disabled=true;try{await B.sendMail(to,SHARE.subject||'منصة قسم الرياضيات',SHARE.text);closeM();toast('أُرسلت الرسالة من بريدك في Outlook')}catch(e){b.disabled=false;toast('تعذّر الإرسال: '+e.message)}},
 signIn:d=>{ss.set(IK,d.id||null);B.signIn().catch(e=>toast(e.message))},
 openSetup:()=>{UI.demo=false;saveUI();location.hash='setup';gateOn('setup')},
 demo:()=>{UI.demo=true;saveUI();gateOff();history.replaceState(null,'',location.pathname+location.search);render()},
 exitDemo:()=>{UI.demo=false;saveUI();gateOn('welcome')},
 copyTxt:d=>copy(d.id),
 joinOk:()=>{B.acceptJoin(JOIN);ss.set(IK,'teacher');ss.set(AK,'1');location.reload()},
 joinNo:()=>{B.dropJoin();location.reload()},
 signOut:()=>B.signOut(),
 syncNow:()=>B.syncNow(),
 refreshNow:()=>B.refresh(true).then(()=>toast('حُدّثت البيانات من SharePoint')),
 saveConn:d=>{const v=id=>{const el=$('#'+id);return el?el.value.trim():''},o=B.cfg(),c={clientId:v('cId'),tenantId:v('cTen'),siteUrl:v('cSite').replace(/\/$/,''),channelLink:$('#cCh')?v('cCh'):o.channelLink,teamsAppId:$('#cApp')?v('cApp'):o.teamsAppId};if(!B.validCfg(c)){toast('تحقق من القيم: معرّف التطبيق بصيغة GUID، والمستأجر، ورابط موقع بالشكل https://…sharepoint.com/sites/…');return}B.saveCfg(c);if(d.id==='signin'){ss.set(IK,'lead');ss.set(AK,'1')}location.replace(location.pathname+location.search)},
 saveChannel:()=>{const c=B.cfg();c.channelLink=$('#cCh').value.trim();if(c.channelLink&&!B.parseChannel(c.channelLink)){toast('رابط القناة غير صالح');return}B.saveCfg(c);toast('حُفظ رابط القناة');render()},
 disconnect:()=>{B.saveCfg({clientId:'',tenantId:'',siteUrl:'',channelLink:'',teamsAppId:''});location.replace(location.pathname+location.search)},
 migrate:()=>{let L=null;try{L=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}if(!L||!L.teachers){toast('لا توجد بيانات محلية من المرحلة 1 على هذا الجهاز');return}
  const map={};L.teachers.forEach(t=>{const m=S.teachers.find(x=>x.email&&t.email&&x.email.toLowerCase()===t.email.toLowerCase());if(m)map[t.id]=m.id});
  const miss=L.teachers.filter(t=>!map[t.id]);MIG={L,map};
  modal('رفع بيانات المرحلة 1 إلى SharePoint',`<p>سيُرفع من هذا الجهاز: ${L.tasks.length} تكليفًا، و${L.visits.length} زيارة، و${L.assessments.length} اختبارًا، وتقدم المنهج والإعلانات والموارد.</p><p>يُطابَق المعلمون بالبريد: ${Object.keys(map).length} من ${L.teachers.length}.</p>${miss.length?`<p class="card" style="border-color:var(--amber)">لن تُرفع بيانات: ${esc(miss.map(t=>t.name+' <'+t.email+'>').join('، '))} لعدم وجود بريدهم في قائمة المعلمين. أضفهم إلى ملف المعلمين وشغّل سكربت التهيئة ثم أعد المحاولة.</p>`:''}<p class="note">البيانات الموجودة في SharePoint تبقى كما هي، والبيانات النموذجية تُرفع كما لو كانت حقيقية، فلا ترفعها إلا إن كانت بياناتك الفعلية.</p>`,[{l:'رفع البيانات',act:'migrateOk',c:'pri'}])},
 migrateOk:()=>{const{L,map}=MIG,m=id=>map[id],ts=Date.now();let n=0;
  L.tasks.forEach(k=>{if(S.tasks.some(x=>x.id===k.id))return;const st={},ov={};for(const tid in k.st){const t=m(tid);if(!t)continue;st[t]=Object.assign({},k.st[tid],{ts});ov[t]={s:k.st[tid].s,p:k.st[tid].p,ts}}if(!Object.keys(st).length)return;
   S.tasks.push(Object.assign({},k,{st,ov,hidden:[],replies:(k.replies||[]).filter(r=>r.by==='lead'||m(r.by)).map(r=>({by:r.by==='lead'?'lead':m(r.by),at:r.at,text:r.text,mig:true})),att:(k.att||[]).map(a=>({id:a.id||uid('f'),name:a.name,url:a.url,mig:true}))}));n++});
  L.visits.forEach(v=>{const t=m(v.tid);if(t&&!S.visits.some(x=>x.id===v.id)){S.visits.push(Object.assign({},v,{tid:t}));n++}});
  L.assessments.forEach(a=>{if(S.assessments.some(x=>x.id===a.id))return;const rows=a.rows.filter(r=>m(r.tid)).map(r=>Object.assign({},r,{tid:m(r.tid)}));if(rows.length){S.assessments.push(Object.assign({},a,{rows}));n++}});
  for(const key in L.progress){const[tid,c]=key.split('|');const t=m(tid);if(t)S.progress[t+'|'+c]=Object.assign({},L.progress[key])}
  (L.ann||[]).forEach(x=>{if(!S.ann.some(y=>y.id===x.id))S.ann.push(x)});(L.res||[]).forEach(x=>{if(!S.res.some(y=>y.id===x.id))S.res.push(x)});
  ['school','lead','termStart','weeks','dayStart','periodMin'].forEach(k=>{if(L.settings&&L.settings[k]!=null)S.settings[k]=L.settings[k]});if(L.units&&L.units.length)S.units=L.units;
  logIt(`رُفعت بيانات المرحلة 1 إلى SharePoint (${n} عنصرًا)`);save();closeM();render();toast('جارٍ رفع البيانات إلى SharePoint…')},
 dlShare:()=>saveFile(SHARE.file,SHARE.text),
 saveSettings:()=>{const s=S.settings;s.school=$('#sSchool').value.trim()||s.school;s.lead=$('#sLead').value.trim()||s.lead;s.termStart=$('#sStart').value||s.termStart;s.weeks=clamp(+$('#sWeeks').value||18,8,24);s.dayStart=/^\d{1,2}:\d{2}$/.test($('#sDay').value)?$('#sDay').value:s.dayStart;s.periodMin=+$('#sPer').value||40;s.leadEmail=$('#sMail').value.trim();s.webhook=$('#sHook').value.trim();save();render();toast('حُفظت الإعدادات')},
 askReset:()=>modal('إعادة التعيين؟','<p>ستُستبدل كل البيانات الحالية بالبيانات النموذجية. احفظ نسخة احتياطية أولًا إن كانت لديك بيانات حقيقية.</p>',[{l:'إعادة التعيين',act:'resetOk',c:'danger'}]),
 resetOk:()=>{S=seed();save();closeM();render();toast('أُعيدت البيانات النموذجية')}
};
const CHG={
 setP:(d,el)=>{const[id,tid]=d.id.split('|'),k=S.tasks.find(x=>x.id===id),a=k.st[tid];a.p=+el.value;if(a.p===100)a.s='review';else if(a.p>0&&a.s==='new')a.s='doing';a.at=nowStamp();a.ts=Date.now();save();taskDetail(id);render()},
 setProg:(d,el)=>{const[tid,c,u]=d.id.split('|');(S.progress[tid+'|'+c]=S.progress[tid+'|'+c]||{})[u]=+el.value;save();render();const n=document.getElementById(el.id);if(n)n.focus()},
 vTeacher:()=>{const t=T($('#vT').value);$('#vC').innerHTML=t.sections.map(s=>`<option>${esc(s[1])}</option>`).join('');$('#vU').innerHTML=S.units.filter(u=>u.grade===t.sections[0][0]).map(u=>`<option>${esc(u.name)}</option>`).join('')},
 tEdit:(d,el)=>{const[id,f]=d.id.split('|'),t=T(id);if(f==='periods')t.periods=+el.value||0;else if(f==='committees')t.committees=el.value.split(/[،,]/).map(x=>x.trim()).filter(Boolean);else t[f]=el.value.trim();save()}
};
if(!globalThis.MD_HEADLESS){
const MUT=new Set(['setSt','addReply','addAtt','ack']);
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const f=ACT[b.dataset.act];if(!f)return;e.preventDefault();if(preview()&&MUT.has(b.dataset.act)){toast('معاينة للقراءة فقط: يحدّث المعلم هذا من حسابه');return}f(b.dataset,b,e)});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.chg&&CHG[el.dataset.chg]){if(preview()&&(el.dataset.chg==='setP'||el.dataset.chg==='setProg')){toast('معاينة للقراءة فقط');render();return}CHG[el.dataset.chg](el.dataset,el)}
 if(el.id==='ft'){F.tid=el.value;render()}if(el.id==='fs'){F.state=el.value;render()}if(el.id==='fy'){F.type=el.value;render()}
 if(el.id==='roleSel'){UI.role=el.value;saveUI();location.hash=UI.role==='lead'?'pulse':'me-tasks';render();window.scrollTo(0,0)}});
document.addEventListener('input',e=>{const el=e.target;if(el.id==='fq'){F.q=el.value;const p=el.selectionStart;render();const n=$('#fq');n.focus();n.setSelectionRange(p,p)}if(el.id==='tkW')$('#tkWv').textContent=el.value});
$('#fileIn').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const text=await file.text();
 try{if(IMPORT==='json'){const d=JSON.parse(text);if(!d.teachers||!d.tasks)throw 0;S=d;save();render();toast('استُعيدت النسخة');return}
  const rows=parseCSV(text);if(rows.length<2){toast('الملف فارغ');return}const body=rows.slice(1);
  if(IMPORT==='tasks'){let n=0,miss=0;const at=nowStamp();body.forEach(r=>{const tid=findTeacher(r[2]);if(!r[0]||!tid){miss++;return}const due=/^\d{4}-\d{2}-\d{2}$/.test((r[3]||'').trim())?r[3].trim():addD(today(),7);
   const ex=S.tasks.find(k=>k.title===r[0].trim()&&k.due===due);if(ex){ex.st[tid]=ex.st[tid]||{s:'new',p:0,at};n++;return}
   S.tasks.unshift({id:uid('k'),title:r[0].trim(),type:TYPES.includes((r[1]||'').trim())?r[1].trim():'مهمة',due,pri:PRIS.includes((r[4]||'').trim())?r[4].trim():'متوسط',w:clamp(+r[5]||2,1,5),notes:r[6]||'',created:today(),st:{[tid]:{s:'new',p:0,at}},att:[],replies:[]});n++});
   logIt(`استُورد ${n} تكليفًا من ملف CSV`);save();render();toast(`استُورد ${n} تكليفًا${miss?`، وتُخطّي ${miss} صفًا لعدم مطابقة المعلم`:''}`)}
  else{const by={};let miss=0;body.forEach(r=>{const[title,grade,cls,tname,skill,val]=r.map(x=>(x||'').trim());const tid=findTeacher(tname);if(!title||!skill||!tid||val===''){miss++;return}
   const a=by[title]=by[title]||{id:uid('a'),title,grade,date:today(),skills:[],rows:[]};if(!a.skills.includes(skill))a.skills.push(skill);let row=a.rows.find(x=>x.cls===cls);if(!row){row={tid,cls,v:[]};a.rows.push(row)}row.v[a.skills.indexOf(skill)]=Math.round(+val.replace('%',''))||0});
   Object.values(by).forEach(a=>{a.rows.forEach(r=>{for(let i=0;i<a.skills.length;i++)if(r.v[i]==null)r.v[i]=0});S.assessments=S.assessments.filter(x=>x.title!==a.title);S.assessments.unshift(a);AID=a.id;logIt(`أُضيف اختبار «${a.title}» إلى تحليل النتائج`)});
   save();location.hash='results';render();toast(`استُورد ${Object.keys(by).length} اختبار${miss?`، وتُخطّي ${miss} صفًا`:''}`)}}
 catch(err){toast('تعذّرت قراءة الملف، تأكد من الصيغة')}});
window.addEventListener('hashchange',()=>{if(GATE&&GATE!=='join'){GATE=location.hash==='#setup'?'setup':'welcome';renderGate();return}render();const h=location.hash.slice(1);if(h.startsWith('me-')){const el=document.getElementById(h);if(el)el.scrollIntoView()}else window.scrollTo(0,0)});
function openSub(sub){const[kind,id]=String(sub||'').split(':');if(!id)return;
 if(kind==='task'&&S.tasks.some(k=>k.id===id&&(UI.role==='lead'||k.st[UI.role])))taskDetail(id);
 else if(kind==='visit'){const v=S.visits.find(x=>x.id===id);if(!v)return;if(UI.role==='lead'){if(v.status==='done')ACT.viewVisit({id});else location.hash='visits'}else{location.hash='me-visits'}}}
async function boot(){
 if(B&&!B.inTeams){JOIN=B.joinOffer();if(JOIN&&JOIN.same){B.dropJoin();JOIN=null}if(JOIN){gateOn('join');return}}
 if(!B){render();return}
 if(!B.configured()){if(UI.demo){gateOff();render()}else gateOn(location.hash==='#setup'?'setup':'welcome');return}
 $('#main').innerHTML='<p class="empty">جارٍ الاتصال بـ Microsoft 365…</p>';
 try{
  const R=await B.start({getS:()=>S,setS:x=>{S=x},render,status:connUI,toast,theme:t=>{document.documentElement.dataset.theme=t==='dark'||t==='contrast'?'dark':'light'},defaults:()=>{const d=seed();return{settings:d.settings,units:d.units}}});
  if(!R){if(ss.get(AK)&&!B.inTeams){ss.set(AK,null);$('#main').innerHTML='<p class="empty">جارٍ التحويل إلى صفحة دخول Microsoft…</p>';return B.signIn().catch(e=>{toast(e.message);gateOn('welcome')})}gateOn(location.hash==='#setup'?'setup':'welcome');return}
  gateOff();ss.set(AK,null);
  {const it=ss.get(IK);ss.set(IK,null);if(it==='lead'&&!B.isLead&&B.myTid)setTimeout(()=>toast('حسابك مسجّل في القسم بصفة معلم، ففُتحت مساحتك'),300)}
  S=R;
  if(B.isLead){if(UI.role!=='lead'&&!T(UI.role))UI.role='lead'}
  else if(B.myTid){UI.role=B.myTid}
  else{$('#tabs').innerHTML='';$('#main').innerHTML=`<h2>حسابك غير مسجّل في قسم الرياضيات</h2><p class="lead">دخلت بالحساب <span dir="ltr">${esc(B.me.email)}</span>، وهو غير موجود في قائمة معلمي القسم. اطلب من المعلم الأول إضافتك إلى ملف المعلمين وتشغيل سكربت التهيئة.</p><button class="btn" data-act="signOut">تسجيل الخروج</button>`;connUI();return}
  saveUI();render();openSub(B.subPage());
 }catch(e){$('#tabs').innerHTML='';$('#main').innerHTML=`<h2>تعذّر الاتصال بـ Microsoft 365</h2><p class="lead">${esc(e.message||String(e))}</p><div class="row"><button class="btn pri" data-act="signIn">إعادة المحاولة</button>${B.inTeams?'':'<button class="btn" data-act="signOut">الدخول بحساب آخر</button>'}<button class="btn" data-act="disconnect">مسح الربط من هذا الجهاز</button></div>`;connUI()}
}
boot();
}else{globalThis.MDApp={setS:x=>{S=x},getS:()=>S,defaults:()=>{const d=seed();return{settings:d.settings,units:d.units}},teacherDigest,digestText,digestTarget,leadDigest,pulseText,adaptiveCard,pulse};}
}
