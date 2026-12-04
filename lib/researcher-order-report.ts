export type OrderReportRow = [label: string, value: string];

const services: Record<string, string> = {
 hist:'بافت‌شناسی و پاتولوژی', mol:'مولکولی و پروتئینی', cell:'تکنیک‌های سلولی',
 bio:'آزمایش‌های بیوشیمیایی', micro:'میکروب‌شناسی', misc:'سایر خدمات',
};
const labels: Record<string, string> = {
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

function record(value: unknown): Record<string, unknown> {
 return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function items(value: unknown): unknown[] {
 return Array.isArray(value) ? value : [];
}
function plain(value: unknown): string {
 return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
}
function translate(value: unknown): string {
 const key=plain(value);
 return Object.hasOwn(labels,key)?labels[key]:key;
}
function join(values: unknown[], separator='، '): string {
 return values.map(plain).filter(Boolean).join(separator);
}
function list(value: unknown): string {
 return join(items(value));
}

export function researcherOrderReport(value: unknown): OrderReportRow[] {
 const form=record(value), client=record(form.client), animal=record(form.animal), analysis=record(form.analysis);
 const selected=new Set(items(form.services).map(plain));
 const rows:OrderReportRow[]=[];
 const row=(label:string,value:unknown)=>{const contents=plain(value);if(contents)rows.push([label,contents]);};
 row('نوع درخواست',translate(form.kind));
 row('خدمات آزمایشگاهی',join([...selected].map(key=>Object.hasOwn(services,key)?services[key]:key)));
 row('عنوان پروژه',client.title);
 row('کارفرما',client.name);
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
  for(const entry of items(record(form.hist).jobs)){
   const job=record(entry);
   row('بافت‌شناسی و پاتولوژی',join([job.sampleName||job.sample,plain(job.qty)&&`${plain(job.qty)} نمونه`,list(job.preps),list(job.stains),job.otherStain,list(job.advanced),job.ihc?'IHC':'',job.tunel?'TUNEL':'',job.markers,list(job.imaging),list(job.analysis)],' · '));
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
 row('جزئیات آنالیز',analysis.custom);
 row('اقلام خروجی',list(analysis.outputs));
 row('توضیحات نهایی',analysis.notes);
 return rows;
}

export function storedResearcherOrderReport(raw: unknown): OrderReportRow[] {
 if(typeof raw!=='string')return [];
 try{return researcherOrderReport(JSON.parse(raw));}
 catch{return [];}
}
