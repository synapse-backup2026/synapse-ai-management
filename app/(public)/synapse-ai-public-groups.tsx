'use client';

import {useState} from 'react';
import {
 Atom, Bot, BrainCircuit, Calculator, ChartBar, ChartNoAxesCombined, ChartScatter, ChartSpline,
 ChevronDown, ClipboardCheck, Dna, FileSearch, FlaskConical, GitBranch, Grid2X2, Layers,
 LibraryBig, Lightbulb, Microscope, Network, NotebookPen, Orbit, PanelsTopLeft, ScanLine, TestTubes, Workflow,
 type LucideIcon,
} from 'lucide-react';
import styles from './synapse-ai-section.module.css';

const groupIcons:Record<string,LucideIcon>={
 'life-sciences':Orbit,data:ChartNoAxesCombined,research:FlaskConical,publications:LibraryBig,discovery:BrainCircuit,
};
const groupEnglish:Record<string,string>={
 'life-sciences':'Cell & Molecular Sciences',
 data:'Data & Results',
 research:'Research Design',
 publications:'Papers & Docs',
 discovery:'Discovery & Innovation',
};
const categoryLabels:Record<string,{en:string;fa:string}>={
 pathology:{en:'AI Pathology',fa:'پاتولوژی دیجیتال هوشمند'},
 genetics:{en:'AI Genomics',fa:'تحلیل هوشمند مولکولی و ژنتیک'},
 culture:{en:'Smart Cell Culture',fa:'کشت سلولی هوشمند'},
 structure:{en:'AI Protein Modeling',fa:'مدل‌سازی هوشمند پروتئین'},
 biostatistics:{en:'AI Biostatistics',fa:'تحلیل هوشمند آمار زیستی'},
 imaging:{en:'AI Image Analysis',fa:'تحلیل هوشمند تصاویر علمی'},
 cytometry:{en:'AI Flow Cytometry',fa:'تحلیل هوشمند فلوسایتومتری'},
 visualization:{en:'AI Data Viz',fa:'بصری‌سازی هوشمند داده‌ها'},
 design:{en:'AI Study Design',fa:'طراحی هوشمند آزمایش'},
 calculators:{en:'Lab Calculators',fa:'محاسبات آزمایشگاهی'},
 'virtual-lab':{en:'Virtual Lab',fa:'آزمایشگاه مجازی و پروتکل‌ها'},
 quality:{en:'AI Quality Review',fa:'کنترل هوشمند کیفیت پژوهش'},
 literature:{en:'AI Paper Search',fa:'جست‌وجو و تحلیل هوشمند مقالات'},
 reviewing:{en:'AI Writing & Review',fa:'نگارش و داوری هوشمند'},
 evidence:{en:'AI Evidence Review',fa:'مرور نظام‌مند و متاآنالیز'},
 illustration:{en:'AI Sci Graphics',fa:'طراحی هوشمند گرافیک علمی'},
 assistant:{en:'AI Research Assistant',fa:'دستیار هوشمند پژوهشی'},
 discovery:{en:'AI Discovery',fa:'ایده‌پردازی و کشف هوشمند'},
 'think-tank':{en:'AI Think Tank',fa:'اتاق هم‌اندیشی هوشمند'},
 personal:{en:'Research Workspace',fa:'فضای شخصی پژوهشگر'},
};
const categoryIcons:Record<string,LucideIcon>={
 pathology:Microscope,genetics:Dna,culture:Grid2X2,structure:Atom,
 biostatistics:ChartBar,imaging:ScanLine,cytometry:ChartScatter,visualization:ChartSpline,
 design:Workflow,calculators:Calculator,'virtual-lab':TestTubes,quality:ClipboardCheck,
 literature:FileSearch,reviewing:NotebookPen,evidence:GitBranch,illustration:Layers,
 assistant:Bot,discovery:Lightbulb,'think-tank':Network,personal:PanelsTopLeft,
};

type Group={id:string;title:string;categories:{id:string;title:string}[]};

export function AiPublicGroups({groups}:{groups:Group[]}){
 const [active,setActive]=useState<string|null>(null);
 return <div className={styles.directory}>
  <div className={styles.groups} aria-label="حوزه‌های SYNAPSE AI">
   {groups.map(group=>{
    const Icon=groupIcons[group.id];
    const expanded=active===group.id;
    return <button key={group.id} id={'synapse-ai-toggle-'+group.id} data-accent={group.id}
     type="button" className={styles.group} aria-expanded={expanded} aria-controls={'synapse-ai-preview-'+group.id}
     onClick={()=>setActive(expanded?null:group.id)}>
     <span className={styles.groupHeader}>
      <span className={styles.glyph}><Icon size={24} strokeWidth={1.8} aria-hidden="true"/></span>
      <span className={styles.groupEnglish} lang="en" dir="ltr">{group.id==='life-sciences'||group.id==='discovery'?<>
       <span className={styles.fullLabel}>{groupEnglish[group.id]}</span>
       <span className={styles.compactLabel}>{group.id==='life-sciences'?'Cell & Molecular':'Discovery & Ideas'}</span>
      </>:groupEnglish[group.id]}</span>
     </span>
     <span className={styles.groupTitle}>{group.title}</span>
     <ChevronDown className={styles.chevron} size={16} aria-hidden="true"/>
     <svg className={styles.cardTrace} aria-hidden="true" focusable="false">
      <rect x="1" y="1" rx="14" pathLength="100" />
      <rect x="1" y="1" rx="14" pathLength="100" />
     </svg>
    </button>;
   })}
  </div>
  {groups.map(group=><div key={group.id} data-accent={group.id} className={styles.reveal} data-open={active===group.id}
   id={'synapse-ai-preview-'+group.id} role="region" aria-labelledby={'synapse-ai-toggle-'+group.id} aria-hidden={active!==group.id} inert={active!==group.id}>
   <div className={styles.revealInner}>
    {group.id==='data'&&<p className={styles.catalogHint}>ابزارهای هوش مصنوعی برای تحلیل داده‌ها و تهیهٔ گزارش پژوهشی</p>}
    <ul className={styles.categories}>
     {group.categories.map(category=>{
      const Icon=categoryIcons[category.id];
      const label=categoryLabels[category.id];
      return <li key={category.id}>
       <span className={styles.categoryHeader}>
        <span className={styles.categoryIcon}><Icon size={20} strokeWidth={1.8} aria-hidden="true"/></span>
        <span className={styles.categoryEnglish} lang="en" dir="ltr">{label?.en}</span>
       </span>
       <span className={styles.categoryTitle}>{label?.fa??category.title}</span>
      </li>;
     })}
    </ul>
   </div>
  </div>)}
 </div>;
}
