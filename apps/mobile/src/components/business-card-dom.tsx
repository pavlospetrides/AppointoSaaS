'use dom';
import CardEditor from '@rantelio/card-ui/editor';
import type {CardIdentity} from '@rantelio/card-ui';
import type {CardStyle} from '@rantelio/contracts';
/** Bundled visual boundary: display metadata/colors only, never Auth/session props. */
export default function BusinessCardDOM({identity,style,locale,active,onSave}:{identity:CardIdentity;style:CardStyle;locale:'en'|'el';active:boolean;onSave:(style:CardStyle)=>Promise<boolean>;dom?:import('expo/dom').DOMProps}){return <div style={{padding:12,color:style.text,background:style.background,borderRadius:20}}><CardEditor identity={identity} initialStyle={style} locale={locale} active={active} onSave={onSave}/></div>;}
