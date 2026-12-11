import {act,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import {HomeFavorite} from './features/home-favorite';
import {PreviewProvider} from './lib/preview-context';
import {accountTransport} from './lib/account-client';
let mockLoading=false;
let mockActor='10000000-0000-4000-8000-000000000001';
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:{profile:{id:mockActor}},loading:mockLoading})}));
jest.mock('./lib/account-client',()=>({accountTransport:jest.fn()}));
const businessId='30000000-0000-4000-8000-000000000001';
const element=()=> <PreviewProvider><HomeFavorite businessId={businessId} name="Fixture" returnTo="/business/fixture"/></PreviewProvider>;
beforeEach(()=>{jest.clearAllMocks();mockLoading=false;mockActor='10000000-0000-4000-8000-000000000001';});

it('uses actor-bound favorite commands and refreshes saved status after success',async()=>{
  let saved=false;
  jest.mocked(accountTransport).mockImplementation(async q=>{if(q.operation==='favorite'){saved=q.saved;return {accepted:true} as never;}return {saved} as never;});
  await render(element());
  const control=await screen.findByRole('button',{name:'Save business: Fixture'});
  await waitFor(()=>expect(control).toBeEnabled());await userEvent.press(control);
  await waitFor(()=>expect(screen.getByRole('button',{name:'Remove saved business: Fixture'})).toBeSelected());
  expect(accountTransport).toHaveBeenCalledWith({operation:'favorite',expectedActorId:mockActor,businessId,saved:true});
});
it('keeps unsaved state after failure and allows a successful retry',async()=>{
  let fail=true;let saved=false;
  jest.mocked(accountTransport).mockImplementation(async q=>{if(q.operation==='favorite'){if(fail)throw Error('offline');saved=q.saved;return {accepted:true} as never;}return {saved} as never;});
  await render(element());
  await waitFor(()=>expect(screen.getByRole('button',{name:'Save business: Fixture'})).toBeEnabled());
  await userEvent.press(screen.getByRole('button',{name:'Save business: Fixture'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load or save. Try again.');
  expect(saved).toBe(false);fail=false;
  await userEvent.press(screen.getByRole('button',{name:'Try again: Save business: Fixture'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Remove saved business: Fixture'})).toBeSelected());
});
it('conceals the previous actor’s saved status immediately when accounts change',async()=>{
  jest.mocked(accountTransport).mockImplementation(async q=>({saved:q.expectedActorId===mockActor&&q.expectedActorId.endsWith('1')} as never));
  const {rerender}=await render(element());
  await waitFor(()=>expect(screen.getByRole('button',{name:'Remove saved business: Fixture'})).toBeSelected());
  await act(async()=>{mockActor='10000000-0000-4000-8000-000000000002';});
  await rerender(element());
  await waitFor(()=>expect(screen.getByRole('button',{name:'Save business: Fixture'})).not.toBeSelected());
});

it('conceals the previous account while session validation is pending',async()=>{
  jest.mocked(accountTransport).mockResolvedValue({saved:true} as never);
  const {rerender}=await render(element());
  await waitFor(()=>expect(screen.getByRole('button',{name:'Remove saved business: Fixture'})).toBeSelected());
  mockLoading=true;await rerender(element());
  expect(screen.queryByRole('button',{name:'Remove saved business: Fixture'})).toBeNull();
});
