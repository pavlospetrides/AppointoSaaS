import {useState} from 'react';
import {onboardingOperationSchema} from '@rantelio/contracts';
import {Action,Label,Notice,Panel} from '../components/ui';
import {bookingStorage} from '../lib/booking-client';
import {usePreview} from '../lib/preview-context';
import {useBusinessWorkspace} from './workspace-context';
import {useWorkspaceRead} from './workspace-read';
import {workspaceCopy} from './workspace-copy';
export function WorkspacePendingSave(){
 const ws=useBusinessWorkspace(),{locale}=usePreview(),c=workspaceCopy[locale],[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const read=useWorkspaceRead(`${ws.actor}:${ws.businessId}`,async()=>{const raw=await bookingStorage.getItem(`rantelio.workspace.operation.${ws.actor}.${ws.businessId}`);if(!raw)return null;const command=onboardingOperationSchema.parse(JSON.parse(raw));if(command.businessId!==ws.businessId||command.expectedActorId!==ws.actor)throw Error('FORBIDDEN');return command;});
 if(!read.data&&!read.error)return null;
 return <Panel><Label>{locale==='el'?'Εκκρεμής αποθήκευση αλλαγών':'Pending business edit'}</Label>{(error||read.error)&&<Notice>{c.error}</Notice>}<Action title={c.recover} disabled={busy||!read.data} onPress={async()=>{if(busy||!read.data)return;setBusy(true);setError(false);try{const command=read.data;await ws.save(command.action,command.id,command.definition);read.refresh();}catch{setError(true);}finally{setBusy(false);}}}/></Panel>;
}
