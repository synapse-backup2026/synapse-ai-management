const services = {
 hist:'بافت‌شناسی و پاتولوژی', mol:'مولکولی و پروتئینی', cell:'تکنیک‌های سلولی',
 bio:'آزمایش‌های بیوشیمیایی', micro:'میکروب‌شناسی', misc:'سایر خدمات',
};
const labels = {
 animal:'مطالعهٔ حیوانی', lab:'خدمات آزمایشگاهی', consult:'مشاوره و طراحی مطالعه',
 rat:'رت', mouse:'موش', rabbit:'خرگوش', other:'سایر',
 male:'نر', female:'ماده', both:'هر دو جنس', review:'تعیین با مشاورهٔ تیم علمی',
 none:'ندارد', tissue:'بافت', soft_tissue:'بافت نرم', hard_tissue:'بافت سخت', serum:'سرم', plasma:'پلاسما', blood:'خون کامل',
 cell:'سلول / لیزات', rna:'RNA / DNA', protein:'پروتئین', medium:'محیط کشت', urine:'ادرار',
 frozen:'فریزشده', fresh:'تازه', fixed:'فیکس‌شده', processed:'فرآوری‌شده',
 treadmill:'تردمیل', aerobic:'هوازی', endurance:'استقامتی', ladder:'نردبان مقاومتی',
 'continuous-treadmill':'تردمیل پیوسته', 'continuous-cycle':'دوچرخهٔ پیوسته',
 'continuous-swim':'شنای پیوسته', hit:'مقاومتی پرفشار (HIT)', hiit:'HIIT',
 'hiit-treadmill':'HIIT تردمیل', 'hiit-cycle':'HIIT دوچرخه', 'hiit-swim':'HIIT شنا',
 min:'دقیقه', session:'جلسه', standard:'استاندارد', custom:'اختصاصی', pcr:'PCR', wb:'Western Blot', elisa:'ELISA',
 chemical:'دارویی / شیمیایی', surgical:'جراحی / آسیب', genetic:'ژنتیکی',
};

function record(value) {
 return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}
function items(value) {
 return Array.isArray(value) ? value : [];
}
function plain(value) {
 return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}
function translate(value) {
 const key=plain(value);
 return Object.hasOwn(labels,key)?labels[key]:key;
}
function join(values, separator='، ') {
 return values.map(plain).filter(Boolean).join(separator);
}
function list(value) {
 return join(items(value));
}

/** @param {unknown} value @param {'stain'|'imaging'} step */
export function histologyStepError(value,step){
 const job=record(value), ihc=items(job.advanced).includes('IHC');
 if(step==='stain'){
  if(items(job.preps).includes('فقط رنگ‌آمیزی')&&!items(job.stains).some(plain)&&!plain(job.otherStain)){
   return 'حداقل یک رنگ‌آمیزی انتخاب کنید یا نام آن را در «سایر رنگ‌آمیزی‌ها» بنویسید.';
  }
  if(ihc&&!plain(job.markers))return 'برای IHC نام مارکر و آنتی‌بادی را وارد کنید.';
 }else{
  if(ihc&&!items(job.imaging).some(mode=>mode==='میکروسکوپی نوری'||mode==='میکروسکوپی فلورسنت'))return 'برای IHC نوع تصویربرداری را انتخاب کنید.';
  if(!items(job.analysis).some(plain))return 'یک روش آنالیز یا «انتخاب روش آنالیز توسط پژوهشگر» را انتخاب کنید.';
 }
 return '';
}

/** @param {unknown} value @returns {[label: string, value: string][]} */
export function researcherOrderReport(value) {
 const form=record(value), client=record(form.client), animal=record(form.animal), analysis=record(form.analysis);
 const selected=new Set(items(form.services).map(plain));
 /** @type {[label: string, value: string][]} */
 const rows=[];
 const row=(label,value)=>{const contents=plain(value);if(contents)rows.push([label,contents]);};
 row('نوع درخواست',translate(form.kind));
 row('خدمات آزمایشگاهی',join([...selected].map(key=>Object.hasOwn(services,key)?services[key]:key)));
 row('عنوان پروژه',client.title);
 row('کارفرما',client.name);
 row('شماره تماس',client.phone);
 row('هدف و توضیح پروژه',client.description);
 row('درخواست تکمیلی برای کد',form.parent_tracking_code);
 if(form.kind==='animal'){
  row('حیوان و نژاد',join([animal.otherSpecies||translate(animal.species),animal.otherStrain||animal.strain,translate(animal.sex)]));
  row('گروه‌های مطالعه',join([plain(animal.groupCount)&&`${plain(animal.groupCount)} گروه`,plain(animal.perGroup)&&`${plain(animal.perGroup)} حیوان در هر گروه`,animal.groupDetails]));
  row('مدل بیماری',animal.otherDisease||animal.disease);
  row('سن و وزن پیشنهادی',join([animal.age,animal.weight]));
  row('روش القا',join([...items(animal.inductionMethods).map(translate),animal.otherInduction]));
  row('مداخله',animal.interventionMode==='none'||animal.interventionMode==='review'?translate(animal.interventionMode):animal.material);
  row('دوز یا میزان مداخله',join([animal.dose,animal.doseUnit==='other'?animal.otherDoseUnit:translate(animal.doseUnit)],' '));
  row('مسیر تجویز',animal.otherRoute||translate(animal.route));
  row('نوع ورزش',join(items(animal.exercise).map(translate)));
  row('زمان‌بندی و مدت مطالعه',animal.duration);
  row('پایش و زمان ارزیابی',animal.observations);
  row('آزمون‌های رفتاری',animal.behaviorMode==='none'||animal.behaviorMode==='review'?translate(animal.behaviorMode):join([...items(animal.behaviors),animal.behaviorOther]));
  row('توضیحات نمونه‌برداری',animal.samplingDetails);
 }
 for(const entry of items(form.samples)){
  const sample=record(entry);
  row(join(['نمونه',sample.id],' '),join([translate(sample.type),sample.name,sample.region,plain(sample.count)&&`${plain(sample.count)} نمونه`,translate(sample.storage),sample.storageNote,plain(sample.purpose)&&`آزمون: ${plain(sample.purpose)}`,sample.notes],' · '));
 }
 if(selected.has('hist')){
  const surfaces={flat:'سطح صاف',margin:'حاشیه / لبه',marked:'سطح علامت‌گذاری‌شده',cross:'مقطع عرضی',longitudinal:'مقطع طولی'};
  for(const entry of items(record(form.hist).jobs)){
   const job=record(entry);
   row('بافت‌شناسی و پاتولوژی',join([job.sampleName||job.sample,plain(job.qty)&&`${plain(job.qty)} نمونه`,list(job.preps),
    job.orientation!=='review'&&job.orientation&&`جهت برش: ${plain(job.orientation==='سایر'?job.otherOrientation:job.orientation)}`,
    plain(job.thickness)&&`ضخامت: ${plain(job.thickness)} µm`,
    plain(job.sections)&&`برش در هر لام: ${plain(job.sections)}`,
    plain(job.slides)&&`لام در هر بلوک: ${plain(job.slides)}`,
    Object.hasOwn(surfaces,plain(job.surface))&&surfaces[plain(job.surface)],
    list(job.stains),job.otherStain,list(job.advanced),job.ihc?'IHC':'',job.tunel?'TUNEL':'',
    job.detection==='dab'?'رنگ‌زا DAB':job.detection==='if'?join(['فلورسنت IF',job.ifCount],' · '):'',
    job.markers,job.markerSource==='client'?'تأمین آنتی‌بادی توسط کارفرما':job.markerSource==='center'?'تأمین آنتی‌بادی توسط پژوهشکده':'',
    list(job.imaging),list(job.analysis),job.notes],' · '));
  }
 }
 if(selected.has('mol')){
  const mol=record(form.mol), sub=record(mol.sub);
  for(const key of items(mol.paths).map(plain)){
   const test=record(Object.hasOwn(sub,key)?sub[key]:undefined);
   row('مولکولی و پروتئینی',join([translate(key),list(test.methods),list(test.targets),test.sample,plain(test.qty)&&`${plain(test.qty)} نمونه`],' · '));
  }
 }
 if(selected.has('cell')){
  const cell=record(form.cell);
  row('آزمون‌های سلولی',join([...items(cell.tests),cell.otherTest]));
 }
 if(selected.has('bio')){
  const bio=record(form.bio);
  row('آزمون‌های بیوشیمیایی',list(bio.tests));
  row('اهداف ELISA',list(bio.elisaTargets));
  const tests=items(bio.tests).map(plain), overrides=record(bio.overrides), testInfo=record(bio.testInfo);
  const methods={review:'روش استاندارد پژوهشکده',standard:'روش استاندارد',custom:'روش اختصاصی',consult:'مشاوره'};
  const suppliers={review:'بررسی توسط پژوهشکده',center:'پژوهشکده',client:'کارفرما'};
  const allocation=(entry)=>{
   const {sample,qty,method,supplier,notes}=record(entry);
   const specimen=items(form.samples).map(record).find(item=>item.id===sample);
   return join([
    specimen&&join(['نمونه',specimen.id,specimen.name,specimen.region],' '),
    plain(qty)&&`تعداد در هر آزمون: ${plain(qty)}`,
    Object.hasOwn(methods,plain(method))&&methods[plain(method)],
    Object.hasOwn(suppliers,plain(supplier))&&`تأمین کیت: ${suppliers[plain(supplier)]}`,
    notes,
   ],' · ');
  };
  for(const [group,entry] of Object.entries(record(bio.groupInfo)))row(group,allocation(entry));
  for(const test of tests)if(Object.hasOwn(overrides,test)&&overrides[test]&&Object.hasOwn(testInfo,test))row(test,allocation(testInfo[test]));
 }
 if(selected.has('micro')){
  const micro=record(form.micro);
  row('آزمون‌های میکروب‌شناسی',join([...items(micro.tests),micro.otherTest]));
 }
 if(selected.has('misc')){
  const misc=record(form.misc);
  row('درخواست اختصاصی',join([misc.title,misc.description],' · '));
 }
 row('روش آنالیز',analysis.mode==='consult'?'مشاوره قبل از اجرا':translate(analysis.mode));
 if(analysis.mode==='custom')row('جزئیات آنالیز',analysis.custom);
 row('اقلام خروجی',list(analysis.outputs));
 const deadlines={review:'پس از بررسی مشخص شود',standard:'عادی',urgent:'فوری، در صورت امکان'};
 const deadline=plain(analysis.deadline);
 if(Object.hasOwn(deadlines,deadline))row('زمان تحویل موردنظر',deadlines[deadline]);
 row('توضیحات نهایی',analysis.notes);
 return rows;
}

/** @param {unknown} value @returns {{name:string, quantity:string, unit:string, notes:string}[]} */
export function requestedLaboratoryServices(value) {
 const form=record(value);
 const rows=[];
 const add=(name,quantity='',notes='')=>rows.push({
  name,quantity:plain(quantity),unit:plain(quantity)?'نمونه':'',notes:plain(notes),
 });
 for(const key of new Set(items(form.services).map(plain).filter(Boolean))){
  const name=Object.hasOwn(services,key)?services[key]:key;
  const data=record(form[key]);
  const start=rows.length;
  if(key==='hist'){
   for(const entry of items(data.jobs)){
    const job=record(entry);
    const work=join([...items(job.preps),...items(job.stains),job.otherStain,...items(job.advanced),
     job.ihc?'IHC':'',job.tunel?'TUNEL':'',...items(job.imaging),...items(job.analysis)]);
    add(work||name,job.qty,join([job.sampleName||job.sample,job.markers,job.notes],' · '));
   }
  }else if(key==='mol'){
   const sub=record(data.sub);
   for(const path of items(data.paths).map(plain).filter(Boolean)){
    const test=record(Object.hasOwn(sub,path)?sub[path]:undefined);
    add(translate(path),test.qty,join([list(test.methods),list(test.targets),test.sample,test.notes],' · '));
   }
  }else if(key==='bio'||key==='cell'||key==='micro'){
   const overrides=record(data.overrides),testInfo=record(data.testInfo);
   for(const test of new Set([...items(data.tests),data.otherTest].map(plain).filter(Boolean))){
    const detail=record(Object.hasOwn(overrides,test)&&overrides[test]&&Object.hasOwn(testInfo,test)?testInfo[test]:undefined);
    add(test,detail.qty,join([detail.notes,key==='bio'&&test.includes('ELISA')&&list(data.elisaTargets)],' · '));
   }
  }else if(key==='misc'&&plain(data.title||data.description)){
   add(plain(data.title)||name,'',data.description);
  }
  if(rows.length===start)add(name);
 }
 return rows;
}
