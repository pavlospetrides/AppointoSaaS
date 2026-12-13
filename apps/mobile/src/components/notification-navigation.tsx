import {Pressable,View} from 'react-native';
import {Link} from 'expo-router';
import {useNotificationInbox} from '@rantelio/api-client/customer-react';
import {notificationCopy} from '@rantelio/i18n';
import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
import {notificationTransport} from '../lib/notification-client';
import {Icon,Label} from './ui';
export function NotificationNavigation({alwaysVisible=false}:{alwaysVisible?:boolean}){const {access,loading}=useAuth();const {locale,colors}=usePreview();const actor=loading?null:access?.profile.id??null;const s=useNotificationInbox(notificationTransport,actor);const c=notificationCopy[locale];return actor||alwaysVisible?<Link href="/notifications" asChild><Pressable accessibilityRole="link" accessibilityLabel={`${c.title}${s.data?`: ${c.unread} ${s.data.unread}`:''}`} style={{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'}}><Icon name="bell"/>{s.data&&s.data.unread>0&&<View style={{position:'absolute',top:0,right:0,borderRadius:12,paddingHorizontal:3,backgroundColor:colors.surface}}><Label kind="small">{s.data.unread>99?'99+':s.data.unread}</Label></View>}</Pressable></Link>:null;}
