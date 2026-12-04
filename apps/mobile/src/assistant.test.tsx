import {renderRouter,screen} from 'expo-router/testing-library';
import {userEvent,waitFor} from '@testing-library/react-native';
import {LiveAssistant} from './features/assistant';
import {PreviewProvider} from './lib/preview-context';
import {emptyAiFilters,requestAiSearch} from '@rantelio/api-client';
import {fixtureOffer} from '../../../tests/e2e/customer-booking-fixture';
const id='10000000-0000-4000-8000-000000000003';let mockAccount:string|null=id;
jest.mock('./lib/auth-context',()=>({useAuth:()=>({access:mockAccount?{profile:{id:mockAccount}}:null,loading:false,refresh:jest.fn()})}));
jest.mock('./lib/auth-client',()=>({authClient:{}}));
jest.mock('@rantelio/api-client',()=>({...jest.requireActual('@rantelio/api-client'),requestAiSearch:jest.fn()}));
const filters={...emptyAiFilters(),service:'haircut',city:'Limassol',maxPriceCents:1500};
const response={requestId:id,status:'clarification' as const,appliedFilters:filters,message:'Which date?',offers:[],nextCursor:null};
beforeEach(()=>{mockAccount=id;jest.clearAllMocks();});
async function show(){return renderRouter({index:()=> <PreviewProvider><LiveAssistant/></PreviewProvider>},{initialUrl:'/'});}
it('retains partial clarification filters, renders exact offers and submits edits explicitly',async()=>{
 jest.mocked(requestAiSearch).mockResolvedValueOnce(response).mockResolvedValue({...response,status:'results',message:'Available appointments matching your filters.',offers:[{offer:fixtureOffer,averageRating:null,reviewCount:0}]});
 await show();await userEvent.type(screen.getByLabelText('Message'),'Kourema Lemeso mexri 15 euro');await userEvent.press(screen.getByRole('button',{name:'Send message'}));
 expect(await screen.findByText('Which date?')).toBeOnTheScreen();await userEvent.type(screen.getByLabelText('Message'),'Tomorrow');await userEvent.press(screen.getByRole('button',{name:'Send message'}));
 expect(await screen.findByText(fixtureOffer.businessName)).toBeOnTheScreen();expect(requestAiSearch).toHaveBeenLastCalledWith(expect.anything(),expect.objectContaining({previousFilters:filters,message:'Tomorrow'}),expect.anything());
 expect(screen.getByRole('link',{name:'Review this appointment'})).toBeOnTheScreen();expect(screen.queryByText('Confirm booking')).toBeNull();
 await userEvent.press(screen.getByRole('button',{name:'Edit filters'}));await userEvent.clear(screen.getByLabelText('Budget in EUR'));await userEvent.type(screen.getByLabelText('Budget in EUR'),'20');await userEvent.press(screen.getByRole('button',{name:'Search with these filters'}));
 await waitFor(()=>expect(requestAiSearch).toHaveBeenLastCalledWith(expect.anything(),expect.objectContaining({previousFilters:{...filters,maxPriceCents:2000}}),expect.anything()));
});
it('shows safe guest login and no synthetic results',async()=>{mockAccount=null;await show();expect(screen.getByRole('link',{name:'Log in'})).toBeOnTheScreen();expect(screen.queryByText('Forma Studio')).toBeNull();expect(requestAiSearch).not.toHaveBeenCalled();});
it('supports unavailable fallback, retry and new conversation',async()=>{
 jest.mocked(requestAiSearch).mockResolvedValue({...response,status:'unavailable',message:'AI search is unavailable. Please use ordinary search.'});await show();await userEvent.type(screen.getByLabelText('Message'),'Tomorrow');await userEvent.press(screen.getByRole('button',{name:'Send message'}));
 expect(await screen.findByText('AI search is unavailable. Please use ordinary search.')).toBeOnTheScreen();expect(screen.getByRole('link',{name:'Ordinary search'})).toBeOnTheScreen();
 await userEvent.press(screen.getByRole('button',{name:'Try again'}));await waitFor(()=>expect(requestAiSearch).toHaveBeenCalledTimes(2));await userEvent.press(screen.getByRole('button',{name:'New conversation'}));expect(screen.queryByText('AI search is unavailable. Please use ordinary search.')).toBeNull();
});
