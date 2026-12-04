import {sampleUnits} from './laboratory-center-policy';

export const handoverUnits=sampleUnits;
export const handoverTemperatures=['دمای محیط','۲۵ درجه سانتی‌گراد','۴ درجه سانتی‌گراد','منفی ۲۰ درجه سانتی‌گراد','منفی ۸۰ درجه سانتی‌گراد','منفی ۱۰۶ درجه سانتی‌گراد','سایر'];
export const handoverPlaces=['پژوهشکده','پذیرش پژوهشکده','آزمایشگاه','تحویل به محقق'];

export type Handover={
 stage:'delivery'|'return';
 sampleCode:string;
 storageMode:string;
 location:string;
 storageDetails:string;
 temperature:string;
 from:string;
 to:string;
 date:string;
 clock:string;
 quantity:number;
 unit:string;
 condition:string;
};
export type SavedHandover=Handover&{id:string};

export function parseHandover(body:Record<string,unknown>,labs:string[]):Handover|null{
 const field=(name:string,max:number)=>{
  const value=typeof body[name]==='string'?body[name].trim():'';
  return value.length<=max?value:null;
 };
 const stage=body.stage;
 if(stage!=='delivery'&&stage!=='return')return null;
 const sampleCode=field('sampleCode',180),storageMode=field('storageMode',60),location=field('location',180);
 const storageDetails=field('storageDetails',900),temperature=field('temperature',12);
 const from=field('from',180),to=field('to',180),date=field('date',10),clock=field('clock',5);
 const unit=field('unit',60),condition=field('condition',500);
 const quantity=Number(field('quantity',18));
 if(!sampleCode||!storageMode||!handoverTemperatures.includes(storageMode)||
    !location||![...handoverPlaces,...labs].includes(location)||storageDetails===null||temperature===null||
    (storageMode==='سایر'&&!temperature)||(temperature!==''&&(!/^-?\d+(?:\.\d{1,2})?$/.test(temperature)||Number(temperature)<-273.15||Number(temperature)>500))||
    !from||!to||!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!clock||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)||
    !Number.isFinite(quantity)||quantity<0.001||quantity>1e9||!unit||!handoverUnits.includes(unit)||!condition)return null;
 const instant=new Date(date+'T12:00:00Z');
 if(!Number.isFinite(+instant)||instant.toISOString().slice(0,10)!==date)return null;
 return {stage,sampleCode,storageMode,location,storageDetails,temperature,from,to,date,clock,quantity,unit,condition};
}
