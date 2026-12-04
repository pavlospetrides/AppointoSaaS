import {renderRouter,screen} from 'expo-router/testing-library';
import {userEvent,waitFor} from '@testing-library/react-native';
import {NotificationsScreen} from './features/notifications';
import {PreviewProvider} from './lib/preview-context';
import {notificationTransport} from './lib/notification-client';
const id='10000000-0000-4000-8000-000000000003';let mockActor:string|null=id;
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:mockActor?{profile:{id:mockActor}}:null,loading:false,networkError:false})}));
jest.mock('./lib/notification-client',()=>({notificationTransport:jest.fn()}));
jest.mock('./lib/native-push',()=>({pushConfigured:false,enableExplainedPush:jest.fn(),openNotificationDestination:jest.fn()}));
const page={items:[{id,appointmentId:id,businessId:null,kind:'created' as const,createdAt:'2026-12-04T10:00:00Z',read:false}],unread:1,nextOffset:null};
beforeEach(()=>{mockActor=id;jest.clearAllMocks();});
const show=()=>renderRouter({index:()=> <PreviewProvider><NotificationsScreen/></PreviewProvider>},{initialUrl:'/'});
it('renders persisted notifications and changes read state through the actor-bound boundary',async()=>{
 jest.mocked(notificationTransport).mockImplementation(async q=>q.operation==='inbox'?page:{accepted:true});await show();expect(await screen.findByText('Appointment confirmed')).toBeOnTheScreen();await userEvent.press(screen.getByRole('button',{name:'Mark as read'}));await waitFor(()=>expect(notificationTransport).toHaveBeenCalledWith({operation:'read',expectedActorId:id,id,read:true}));expect(screen.getByText('Device delivery is awaiting approved setup and physical-device validation.')).toBeOnTheScreen();
});
it('shows honest empty, error/retry and guest states',async()=>{
 jest.mocked(notificationTransport).mockRejectedValueOnce(Error('offline')).mockResolvedValue({items:[],unread:0,nextOffset:null});await show();expect(await screen.findByText('Notifications could not be loaded.')).toBeOnTheScreen();await userEvent.press(screen.getByRole('button',{name:'Try again'}));expect(await screen.findByText('No notifications yet.')).toBeOnTheScreen();
});
it('does not request private data for guests',async()=>{mockActor=null;await show();expect(screen.getByRole('link',{name:'Sign in to view notifications'})).toBeOnTheScreen();expect(notificationTransport).not.toHaveBeenCalled();});
