export function consolidationReviewStages(user:any):string[]{
 if(!user||user.laboratory)return [];
 const roles=user.orgRoles||[];
 return [
  ...(user.manager||roles.includes('research_manager')||roles.includes('technical_project')?['technical']:[]),
  ...(user.manager||roles.includes('executive_director')||roles.includes('senior_research')?['senior']:[]),
 ];
}
