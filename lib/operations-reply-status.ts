// Display state shared by the intake list and unit desks.
const communication = ' FROM ops_communications c WHERE c.request_id=ops_items.id AND ';
const sent = "c.direction='outbound' AND c.delivery_status='sent' AND c.message_id<>''";
export const lastSentReplySQL = '(SELECT MAX(c.created_at)'+communication+sent+')';
const lastIncoming = '(SELECT MAX(c.created_at)'+communication+"c.direction='inbound')";
export const answeredReplySQL = '('+lastSentReplySQL+' IS NOT NULL AND '+lastSentReplySQL+'>=COALESCE('+lastIncoming+',ops_items.created_at))';
