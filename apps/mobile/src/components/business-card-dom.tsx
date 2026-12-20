'use dom';
import {useCallback,useEffect,useRef} from 'react';
import CardEditor from '@rantelio/card-ui/editor';
import type {CardIdentity} from '@rantelio/card-ui';
import type {CardStyle} from '@rantelio/contracts';
import type {palettes} from '@rantelio/design-tokens';
type AppTheme={mode:'light'|'dark';colors:Record<keyof typeof palettes.light,string>};
/** Only scoped display metadata, theme tokens and colors cross this boundary. */
export default function BusinessCardDOM({identity,style,appTheme,locale,active,available,onSave,onStage}:{identity:CardIdentity;style:CardStyle;appTheme:AppTheme;locale:'en'|'el';active:boolean;available:boolean;onSave:(style:CardStyle)=>Promise<boolean>;onStage:(stage:string)=>Promise<void>;dom?:import('expo/dom').DOMProps}){
 const stage=useRef(onStage);useEffect(()=>{stage.current=onStage;},[onStage]);const physicsReady=useCallback(()=>{void stage.current('physics-ready');},[]);
 useEffect(()=>{const root=document.documentElement,body=document.body;root.style.colorScheme=appTheme.mode;root.style.background=appTheme.colors.background;body.style.background=appTheme.colors.background;body.style.color=appTheme.colors.text;body.style.margin='0';},[appTheme]);
 useEffect(()=>{void stage.current('dom-mounted');let frame=0;frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>void stage.current('first-frame'));});return()=>cancelAnimationFrame(frame);},[]);
 return <div style={{color:appTheme.colors.text,background:appTheme.colors.background}}><CardEditor identity={identity} initialStyle={style} environment={appTheme.colors} locale={locale} active={active} available={available} onSave={onSave} onReady={physicsReady}/></div>;
}
