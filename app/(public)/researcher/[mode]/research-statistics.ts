export type Point={group:string;value:number};

const mean=(values:number[])=>values.reduce((sum,value)=>sum+value,0)/values.length;
const squares=(values:number[],center:number)=>values.reduce((sum,value)=>sum+(value-center)**2,0);

export function describe(points:Point[]){
 const grouped=new Map<string,number[]>();
 for(const point of points){
  const values=grouped.get(point.group);
  if(values)values.push(point.value);
  else grouped.set(point.group,[point.value]);
 }
 return [...grouped].map(([group,values])=>{
  const average=mean(values), count=values.length;
  return {group,count,mean:average,variance:count>1?squares(values,average)/(count-1):null};
 });
}

export function regression(points:Point[]){
 if(points.length<3||points.some(({group})=>!group.trim()||!Number.isFinite(Number(group))))return null;
 const x=points.map(point=>Number(point.group)),y=points.map(point=>point.value);
 const mx=mean(x),my=mean(y),xx=squares(x,mx),yy=squares(y,my);
 if(!xx||!yy)return null;
 const xy=x.reduce((sum,value,index)=>sum+(value-mx)*(y[index]-my),0),slope=xy/xx;
 return {slope,intercept:my-slope*mx,rSquared:Math.min(1,xy**2/(xx*yy)),count:x.length};
}

export function welch(points:Point[]){
 const groups=describe(points);
 if(groups.length!==2)return null;
 const [first,second]=groups;
 if(first.variance===null||second.variance===null)return null;
 const a=first.variance/first.count,b=second.variance/second.count;
 if(a+b===0)return null;
 return {t:(first.mean-second.mean)/Math.sqrt(a+b),df:(a+b)**2/(a*a/(first.count-1)+b*b/(second.count-1))};
}

export function anova(points:Point[]){
 const groups=describe(points);
 if(groups.length<2||groups.some(group=>group.variance===null))return null;
 const overall=mean(points.map(point=>point.value));
 const within=groups.reduce((sum,group)=>sum+(group.count-1)*(group.variance??0),0);
 if(!within)return null;
 const between=groups.reduce((sum,group)=>sum+group.count*(group.mean-overall)**2,0);
 const dfBetween=groups.length-1,dfWithin=points.length-groups.length;
 return {f:(between/dfBetween)/(within/dfWithin),dfBetween,dfWithin};
}
