import * as Linking from 'expo-linking';
import {openNotificationDestination} from './lib/native-push';
jest.mock('expo-linking',()=>({...jest.requireActual('expo-linking'),openURL:jest.fn()}));
it('opens an authorized business notification in native appointment navigation',async()=>{
 const navigate=jest.fn();await openNotificationDestination({businessId:'30000000-0000-4000-8000-000000000099',appointmentId:'70000000-0000-4000-8000-000000000099'},navigate);
 expect(navigate).toHaveBeenCalledWith('/workspace/30000000-0000-4000-8000-000000000099/appointment/70000000-0000-4000-8000-000000000099');expect(Linking.openURL).not.toHaveBeenCalled();
});
