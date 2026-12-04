import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {ComponentRef} from 'react';
import {ActivityIndicator,KeyboardAvoidingView,ScrollView,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {AssistantConversation,requestAiSearch,AssistantError,aiBookingPath,aiFallback,formatCyprusInstant} from '@rantelio/api-client';
import {assistantCopy,money} from '@rantelio/i18n';
import type {AiResult} from '@rantelio/contracts';
import {authClient} from '../lib/auth-client';
import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
import {Action,Chip,Field,Icon,Label,Notice,Page,Panel,Row} from '../components/ui';
import {AssistantFilters,FilterSummary} from './assistant-filters';
export function LiveAssistant(){
 const auth=useAuth();const {t}=usePreview();
 if(auth.loading)return <Page title={t.assistant} synthetic={false}><ActivityIndicator/></Page>;
 return <Conversation key={auth.access?.profile.id??'guest'} account={auth.access?.profile.id??null}/>;
}
function OfferCard({value}:{value:AiResult['offers'][number]}){
 const {locale,t}=usePreview();const c=assistantCopy[locale];const o=value.offer;
 return <Panel><Label kind="title" selectable>{o.businessName}</Label><Label selectable>{o.serviceName}</Label><Label selectable>{o.city} · {o.district}</Label><Label selectable>{formatCyprusInstant(o.startsAt,locale)} · {o.timezone}</Label><Label selectable>{o.staffPublicName}</Label><Row style={{justifyContent:'space-between'}}><Label selectable>{o.durationMinutes} {t.minutes}</Label><Label selectable kind="title">{money(o.priceCents,locale)}</Label></Row>{value.averageRating!==null&&value.reviewCount>0&&<Label selectable>{value.averageRating.toFixed(1)} / 5 · {value.reviewCount} {c.reviews}</Label>}<Action title={c.review} href={aiBookingPath(value)}/></Panel>;
}
function Conversation({account}:{account:string|null}){
 const {t,locale,colors}=usePreview();const c=assistantCopy[locale];const insets=useSafeAreaInsets();const {refresh}=useAuth();
 const [conversation]=useState(()=>{const state=new AssistantConversation((request,signal)=>authClient?requestAiSearch(authClient,request,signal):Promise.reject(new AssistantError('UNAVAILABLE')));state.setAccount(account);return state;});
 const state=useSyncExternalStore(conversation.subscribe,conversation.getSnapshot,conversation.getSnapshot);const [draft,setDraft]=useState('');const [editing,setEditing]=useState(false);const list=useRef<ComponentRef<typeof ScrollView>>(null);const nearBottom=useRef(true);const [showJump,setShowJump]=useState(false);
 useEffect(()=>()=>conversation.dispose(),[conversation]);
 useEffect(()=>{if(state.error==='AUTH_REQUIRED')void refresh();},[state.error,refresh]);
 const fallback=aiFallback(state.filters);const send=async()=>{if(!draft.trim()||state.busy)return;nearBottom.current=true;const message=draft;setDraft('');await conversation.send(message,locale);};
 const reset=()=>{conversation.reset();setDraft('');setEditing(false);nearBottom.current=true;list.current?.scrollTo({y:0,animated:false});};
 return <KeyboardAvoidingView style={{flex:1,backgroundColor:colors.background}} behavior={process.env.EXPO_OS==='ios'?'padding':'height'} keyboardVerticalOffset={insets.top+56}>
 <ScrollView ref={list} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" scrollEventThrottle={100} onScroll={event=>{const {contentOffset,contentSize,layoutMeasurement}=event.nativeEvent;nearBottom.current=contentSize.height-contentOffset.y-layoutMeasurement.height<120;setShowJump(!nearBottom.current);}} onContentSizeChange={()=>{if(nearBottom.current&&state.messages.length>0)list.current?.scrollToEnd({animated:false});}} style={{flex:1}} contentContainerStyle={{padding:20,gap:20,width:'100%',maxWidth:720,alignSelf:'center'}}>
 <Row style={{justifyContent:'space-between'}}><Icon name="spark" size={28}/><Action title={c.newChat} secondary onPress={reset}/></Row>
 {state.messages.length===0&&<><Label kind="headline">{c.intro}</Label><Label kind="muted">{c.body}</Label></>}<Notice>{c.privacy}</Notice>
 {!account||state.error==='AUTH_REQUIRED'?<><Notice>{c.login}</Notice><Action title={t.login} href="/login?next=%2Fassistant"/></>:<>
 {state.messages.length===0&&<View style={{gap:8}}>{c.examples.map(example=><Chip key={example} title={example} disabled={state.busy} onPress={()=>setDraft(example)}/>)}</View>}
 {state.messages.map((message,index)=><View key={index} style={{alignSelf:message.role==='user'?'flex-end':'flex-start',maxWidth:'95%',backgroundColor:message.role==='user'?colors.soft:colors.surface,borderRadius:18,padding:16,gap:6}}><Label kind="small">{message.role==='user'?c.you:c.assistant}</Label><Label selectable>{message.text}</Label></View>)}
 {state.busy&&<View accessibilityLiveRegion="polite" style={{gap:8}}><ActivityIndicator color={colors.accent}/><Label>{c.searching}</Label></View>}
 {state.filters&&<FilterSummary filters={state.filters}/>}
 <Action title={c.edit} secondary disabled={state.busy} onPress={()=>{nearBottom.current=false;setEditing(true);}}/>
 {editing&&<AssistantFilters initial={state.filters} busy={state.busy} onClose={()=>setEditing(false)} onApply={f=>{setEditing(false);nearBottom.current=true;void conversation.edit(f,locale);}}/>}
 {state.result?.status==='results'&&state.result.offers.map(value=><OfferCard key={[value.offer.businessId,value.offer.locationId,value.offer.serviceId,value.offer.staffId,value.offer.startsAt].join(':')} value={value}/>)}
 {state.result?.nextCursor&&<Action title={c.more} disabled={state.busy} onPress={()=>void conversation.more(locale)}/>}
 {state.error&&<View accessibilityRole="alert"><Notice>{c.errors[state.error]}</Notice></View>}
 {(state.error||state.result?.status==='unavailable')&&!state.busy&&<Action title={t.retry} secondary onPress={()=>void conversation.retry()}/>}
 </>}
 {fallback.unsupported.length>0&&<Notice>{c.unsupported} {fallback.unsupported.map(k=>c.fields[k]).join(', ')}</Notice>}<Action title={c.fallback} href={fallback.path} secondary/>
 </ScrollView>
 {showJump&&<Action title={c.jump} secondary onPress={()=>{nearBottom.current=true;list.current?.scrollToEnd({animated:false});setShowJump(false);}}/>}
 {account&&state.error!=='AUTH_REQUIRED'&&<View style={{padding:12,paddingBottom:Math.max(12,insets.bottom),gap:8,width:'100%',maxWidth:720,alignSelf:'center',borderTopWidth:1,borderTopColor:colors.border}}><Field label={c.message} placeholder={t.aiPlaceholder} value={draft} onChangeText={setDraft} maxLength={1000} multiline editable={!state.busy} style={{maxHeight:120}}/><Action title={c.send} disabled={!draft.trim()||state.busy} onPress={()=>void send()}/></View>}
 </KeyboardAvoidingView>;
}
