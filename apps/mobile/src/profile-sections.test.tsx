import {act,render,screen,userEvent,waitFor} from '@testing-library/react-native';
import {Linking} from 'react-native';
import {publicReviews} from '@rantelio/api-client';
import {ProfileReviews} from './features/profile-reviews';
import {ProfileAbout} from './features/profile-about';
import {PreviewProvider} from './lib/preview-context';
import type {ProfileModel,ProfileDetails} from './features/profile-data';

let mockLoading=false;
let mockActor='actor-one';
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('./lib/auth-context',()=>({useAuth:()=>({loading:mockLoading,access:mockActor?{profile:{id:mockActor}}:null})}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),publicReviews:jest.fn()}));
jest.mock('./features/customer-account',()=>{const {Text}=jest.requireActual('react-native');return {ReviewReport:({user,reviewId}:{user:string;reviewId:string})=><Text>{`report:${user}:${reviewId}`}</Text>};});
const businessId='30000000-0000-4000-8000-000000000001';
const review={id:'review-one',rating:4,body:'Published appointment feedback',createdAt:'2026-12-10T12:00:00Z',response:'Thank you for visiting',responseAt:'2026-12-11T12:00:00Z',verifiedAppointment:true as const};
const page={count:12,average:4.25,reviews:[review],nextOffset:10};
const element=(id=businessId,synthetic=false)=><PreviewProvider><ProfileReviews businessId={id} synthetic={synthetic}/></PreviewProvider>;
beforeEach(()=>{jest.clearAllMocks();mockLoading=false;mockActor='actor-one';});

it('keeps demo reviews honest without querying public inventory',async()=>{
  await render(element(businessId,true));
  expect(screen.getByText('No reviews yet')).toBeOnTheScreen();
  expect(publicReviews).not.toHaveBeenCalled();
});
it('renders actual ratings, published bodies, dates and responses and paginates',async()=>{
  jest.mocked(publicReviews).mockResolvedValueOnce(page).mockResolvedValueOnce({...page,reviews:[{...review,id:'review-two',body:'Second page'}],nextOffset:null});
  await render(element());
  expect(await screen.findByText('Published appointment feedback')).toBeOnTheScreen();
  expect(screen.getByText('4.25')).toBeOnTheScreen();
  expect(screen.getByText('12 Reviews')).toBeOnTheScreen();
  expect(screen.getByText('10 Dec 2026')).toBeOnTheScreen();
  expect(screen.getByText('Thank you for visiting')).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button',{name:'More reviews'}));
  expect(await screen.findByText('Second page')).toBeOnTheScreen();
  expect(publicReviews).toHaveBeenLastCalledWith(expect.anything(),businessId,10,expect.any(AbortSignal));
  expect(screen.getByRole('button',{name:'Previous reviews'})).toBeOnTheScreen();
});
it('shows failure and recovers to a resolved empty state',async()=>{
  jest.mocked(publicReviews).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce({count:0,average:null,reviews:[],nextOffset:null});
  await render(element());
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load or save. Try again.');
  expect(screen.queryByText('No reviews yet')).toBeNull();
  await userEvent.press(screen.getByRole('button',{name:'Try again'}));
  expect(await screen.findByText('No reviews yet')).toBeOnTheScreen();
});
it('cancels the old business request and rejects a late response',async()=>{
  let resolve!: (value:typeof page)=>void;
  jest.mocked(publicReviews).mockImplementationOnce(()=>new Promise(r=>{resolve=r;})).mockResolvedValueOnce({count:0,average:null,reviews:[],nextOffset:null});
  const {rerender}=await render(element());
  const signal=jest.mocked(publicReviews).mock.calls[0]![3]!;
  expect(screen.getByText('Loading…')).toBeOnTheScreen();
  expect(screen.queryByText('No reviews yet')).toBeNull();
  await rerender(element('another-business'));
  expect(signal.aborted).toBe(true);
  await act(async()=>resolve(page));
  expect(await screen.findByText('No reviews yet')).toBeOnTheScreen();
  expect(screen.queryByText(review.body)).toBeNull();
});
it('conceals report actions while auth validates and binds them to the new actor',async()=>{
  jest.mocked(publicReviews).mockResolvedValue(page);
  const {rerender}=await render(element());
  expect(await screen.findByText('report:actor-one:review-one')).toBeOnTheScreen();
  mockLoading=true;await rerender(element());
  expect(screen.queryByText('report:actor-one:review-one')).toBeNull();
  mockLoading=false;mockActor='actor-two';await rerender(element());
  expect(screen.getByText('report:actor-two:review-one')).toBeOnTheScreen();
});

const business={id:businessId,synthetic:false,description:'Actual public description',location:{address:'Main street 4',city:'Limassol',district:'Limassol'},publicContact:{phone:'+357 22000000',email:'studio@example.test',website:'https://example.test/booking'}} as ProfileModel;
const details={branches:[{id:'branch-one',address:'Published branch 2',city:'Paphos',district:'Paphos',hours:[{weekday:1,opens:'09:00:00',closes:'17:00:00'}]}],policy:{leadMinutes:60,horizonDays:30,cancellationCutoffMinutes:120,slotStepMinutes:15,policyVersion:1}} as ProfileDetails;
it('preserves public branches, exact hours and policy without displaying raw website URLs',async()=>{
  await render(<PreviewProvider><ProfileAbout business={business} details={details} loading={false} error={false} retry={jest.fn()}/></PreviewProvider>);
  expect(screen.getByText('Actual public description')).toBeOnTheScreen();
  expect(screen.getByText('Published branch 2, Paphos, Paphos')).toBeOnTheScreen();
  expect(screen.getByText('Monday')).toBeOnTheScreen();
  expect(screen.getByText('09:00–17:00')).toBeOnTheScreen();
  expect(screen.getByText('Free cancellation or rescheduling until 2 hours before the appointment.')).toBeOnTheScreen();
  expect(screen.getByRole('button',{name:'Visit website'})).toBeOnTheScreen();
  expect(screen.queryByText(business.publicContact.website)).toBeNull();
});
it('shows only existing description and demo notice for synthetic about data',async()=>{
  await render(<PreviewProvider><ProfileAbout business={{...business,synthetic:true}} details={details} loading={false} error={false} retry={jest.fn()}/></PreviewProvider>);
  expect(screen.getByText('Actual public description')).toBeOnTheScreen();
  expect(screen.getByText('Demo preview · Illustrative photos and synthetic business data.')).toBeOnTheScreen();
  expect(screen.queryByText('Published branch 2, Paphos, Paphos')).toBeNull();
  expect(screen.queryByText(/\+357 22000000/)).toBeNull();
});
it('retains existing public description during detail loading and retries detail errors',async()=>{
  const retry=jest.fn();
  const {rerender}=await render(<PreviewProvider><ProfileAbout business={business} details={null} loading error={false} retry={retry}/></PreviewProvider>);
  expect(screen.getByText('Actual public description')).toBeOnTheScreen();
  expect(screen.queryByText('Booking & cancellation')).toBeNull();
  await rerender(<PreviewProvider><ProfileAbout business={business} details={null} loading={false} error retry={retry}/></PreviewProvider>);
  await userEvent.press(screen.getByRole('button',{name:'Try again'}));
  expect(retry).toHaveBeenCalledTimes(1);
});
it('opens only the published contact target and handles a failed opener',async()=>{
  const open=jest.spyOn(Linking,'openURL').mockRejectedValueOnce(Error('unavailable')).mockResolvedValueOnce(undefined);
  await render(<PreviewProvider><ProfileAbout business={business} details={null} loading={false} error={false} retry={jest.fn()}/></PreviewProvider>);
  await userEvent.press(screen.getByRole('button',{name:'Visit website'}));
  expect(open).toHaveBeenCalledWith(business.publicContact.website);
  expect(await screen.findByRole('alert')).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button',{name:'Visit website'}));
  await waitFor(()=>expect(screen.queryByRole('alert')).toBeNull());
  open.mockRestore();
});
