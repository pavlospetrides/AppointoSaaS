import {useAuth} from '../lib/auth-context';
import {usePreview} from '../lib/preview-context';
import {Action,Label,Row} from './ui';
export function AuthConnectionBanner(){const {access,networkError,refresh}=useAuth(),{locale,t}=usePreview();return access&&networkError?<Row><Label accessibilityLiveRegion="polite">{locale==='el'?'Επανασύνδεση. Τα στοιχεία σας διατηρούνται.':'Reconnecting. Your entries are preserved.'}</Label><Action title={t.retry} secondary onPress={()=>void refresh()}/></Row>:null;}
