import type {OrderReportRow} from '../lib/researcher-order-report';

export function ResearcherOrderReport({rows}:{rows:OrderReportRow[]}){
 return <div style={{overflowX:'auto'}}>
  <table style={{width:'100%',tableLayout:'fixed',overflowWrap:'anywhere',fontSize:'1rem'}}>
   <caption style={{textAlign:'start',fontWeight:700}}>خدمات، آزمون‌ها و نمونه‌های ثبت‌شده</caption>
   <tbody>{rows.map(([label,value],index)=><tr key={index}>
    <th scope="row" style={{width:'30%',textAlign:'start',verticalAlign:'top',padding:'.5rem'}}>{label}</th>
    <td dir="auto" style={{whiteSpace:'pre-wrap',padding:'.5rem'}}>{value}</td>
   </tr>)}</tbody>
  </table>
 </div>;
}
