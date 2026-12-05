export type OperationsReplyChannel = 'portal' | 'gmail' | 'phone' | 'email';

export function operationsReplyChannel(request: {
 direction?: string;
 channel?: string;
 source_type?: string;
 sourceType?: string;
 source_labels?: string;
 sourceLabels?: Record<string, unknown>;
}): OperationsReplyChannel | null {
 if(request.direction==='outbound')return null;
 let labels=request.sourceLabels;
 if(!labels&&request.source_labels){
  try{labels=JSON.parse(request.source_labels)}catch{return null}
 }
 const source=request.source_type||request.sourceType;
 if(String(labels?.ticket_researcher_form)==='1'&&typeof labels?.researcher_account_id==='string'&&labels.researcher_account_id)return 'portal';
 if(request.channel==='gmail'||source==='gmail')return 'gmail';
 if(request.channel==='phone'||source==='incoming')return 'phone';
 return 'email';
}
