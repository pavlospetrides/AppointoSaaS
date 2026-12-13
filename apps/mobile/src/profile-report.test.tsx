import {render,screen,userEvent,waitFor} from '@testing-library/react-native';
import {ReviewReport} from './features/customer-account';
import {PreviewProvider} from './lib/preview-context';
import {accountTransport} from './lib/account-client';

let mockLoading=false;let mockActor='10000000-0000-4000-8000-000000000001';
jest.mock('./lib/auth-client',()=>({authClient:null}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({loading:mockLoading,access:{profile:{id:mockActor}}})}));
jest.mock('./lib/account-client',()=>({accountTransport:jest.fn()}));
jest.mock('./features/privacy',()=>({NativePrivacyPanel:()=>null}));
jest.mock('./features/notifications',()=>({NotificationBadge:()=>null}));
const reviewId='70000000-0000-4000-8000-000000000001';
const element=(user=mockActor)=><PreviewProvider><ReviewReport user={user} reviewId={reviewId}/></PreviewProvider>;
beforeEach(()=>{jest.clearAllMocks();mockLoading=false;mockActor='10000000-0000-4000-8000-000000000001';});

it('preserves the existing report reason and actor-bound moderation command',async()=>{
  jest.mocked(accountTransport).mockResolvedValue({accepted:true});
  await render(element());
  await userEvent.press(screen.getByRole('button',{name:'Report review'}));
  await userEvent.press(screen.getByRole('button',{name:'Spam'}));
  await userEvent.press(screen.getAllByRole('button',{name:'Report review'})[1]!);
  await waitFor(()=>expect(accountTransport).toHaveBeenCalledWith({operation:'report',expectedActorId:mockActor,reviewId,reason:'spam'}));
  expect(await screen.findByText('Accepted')).toBeOnTheScreen();
});
it('conceals report controls during auth validation and resets reason state after actor change',async()=>{
  const {rerender}=await render(element());
  await userEvent.press(screen.getByRole('button',{name:'Report review'}));
  await userEvent.press(screen.getByRole('button',{name:'Spam'}));
  mockLoading=true;await rerender(element());
  expect(screen.queryByRole('button',{name:'Report review'})).toBeNull();
  mockLoading=false;mockActor='10000000-0000-4000-8000-000000000002';await rerender(element());
  expect(screen.queryByRole('button',{name:'Spam'})).toBeNull();
  await rerender(element('10000000-0000-4000-8000-000000000001'));
  expect(screen.queryByRole('button',{name:'Report review'})).toBeNull();
  expect(accountTransport).not.toHaveBeenCalled();
});
