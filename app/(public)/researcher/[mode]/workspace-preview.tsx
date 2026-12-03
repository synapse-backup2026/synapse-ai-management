import {AssistantTools,LabTools,PlanningTool,ThinkTank,VisionTools} from './workspace-tools';
import {SpecialistTools} from './workspace-specialists';
import DataStudio from './workspace-studio';
import {terms} from './scientific-terminology';
import {workspaces,type WorkspaceId} from './workspace-catalog';
import styles from './dashboard-home.module.css';

export function WorkspacePreview({workspace,session}:{workspace:WorkspaceId;session:boolean}){
 const {title,description,state}=workspaces[workspace];
 const content={
  assistant:<AssistantTools/>,
  studio:<DataStudio/>,
  lab:<LabTools/>,
  vision:<VisionTools/>,
  ideas:<ThinkTank session={session}/>,
  design:<><h2><bdi>{terms.factorial.name}</bdi></h2><PlanningTool mode="design"/></>,
  personal:<SpecialistTools key="personal" workspace="personal"/>,
  reviewer:<SpecialistTools key="reviewer" workspace="reviewer"/>,
  quality:<SpecialistTools key="quality" workspace="quality"/>,
  molecular:<SpecialistTools key="molecular" workspace="molecular"/>,
  culture:<SpecialistTools key="culture" workspace="culture"/>,
  interpretation:<SpecialistTools key="interpretation" workspace="interpretation"/>,
 }[workspace];
 return <section className={styles.workspacePreview} aria-label={title}>
  <h1>{title}</h1>
  <p>{description} · {state}</p>
  {content}
 </section>;
}
