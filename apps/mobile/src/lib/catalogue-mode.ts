import { useEffect } from 'react';
import { useGlobalSearchParams } from 'expo-router';
import { usePreview } from './preview-context';

/** Preview is explicitly selected; missing configuration or network failure never selects it. */
export function useCatalogueMode(){
  const {preview}=useGlobalSearchParams<{preview?:string}>();
  const {catalogueMode,setCatalogueMode}=usePreview();
  const selected=preview==='synthetic'?'synthetic':preview==='live'?'live':catalogueMode;
  useEffect(()=>{setCatalogueMode(selected);},[selected,setCatalogueMode]);
  return selected;
}
