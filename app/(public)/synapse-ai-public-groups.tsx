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
     <span className={styles.glyph}><Icon size={24} strokeWidth={1.8} aria-hidden="true"/></span>
     <span>{group.title}</span>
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
    <ul className={styles.categories}>
     {group.categories.map(category=>{
      const Icon=categoryIcons[category.id];
      return <li key={category.id}><Icon size={20} strokeWidth={1.8} aria-hidden="true"/> {category.title}</li>;
     })}
    </ul>
   </div>
  </div>)}
 </div>;
}
