const mobilePrefixes = ["900","901","902","903","904","905","91","920","921","922","923","93","990","991","992","993","994","99510","99550","996","9981","9982","99830","99831","99832","99888","99900","99901","99902","99903","9991","99921","99930","99931","99932","99933","99934","9995","99969","99977","9998","9999"] as const;
const persianName = /^[آ-غف-یپچژگکۀ]+(?:[ \u200c'’-][آ-غف-یپچژگکۀ]+)*$/u;

export function countResearcherWords(value:string){
 return value.match(/[\p{L}\p{N}]+(?:[‌'’.-][\p{L}\p{N}]+)*/gu)?.length || 0;
}

export function validResearcherContact(name:string,phone:string,email:string){
 const cleaned=phone.replace(/[۰-۹٠-٩]/g,digit=>String('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩'.indexOf(digit)%10)).replace(/[\s()-]/g,'');
 const national=cleaned.match(/^(?:0(?!0)|\+98|0098)(9[0-9]{9})$/)?.[1];
 const fullName=name.trim();
 return persianName.test(fullName)&&/\s/u.test(fullName)&&!!national&&
  mobilePrefixes.some(prefix=>national.startsWith(prefix))&&/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email.trim());
}
