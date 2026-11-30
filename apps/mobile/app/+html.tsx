import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';
export default function Html({ children }: { children:ReactNode }) {
  const { headNodes,bodyNodes,htmlAttributes,bodyAttributes } = useServerDocumentContext();
  return <html lang="en" {...htmlAttributes}><head><meta charSet="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="description" content="Rantelio · Cyprus local services. Demo interface only; no real bookings." /><title>Rantelio</title><ScrollViewStyleReset />{headNodes}</head><body {...bodyAttributes}>{children}{bodyNodes}</body></html>;
}
