import {marketplaceQuerySchema} from '@rantelio/contracts';
import {parseExploreEntry,datePreset,applyExplorePatch,filterCount,priceCents,categorySuggestions} from './features/explore-model';
import {previewPlatformCategories} from '@rantelio/preview';

it('fails closed for malformed, repeated, inconsistent and unregistered category parameters',()=>{
 for(const params of [{discovery:'{'},{query:['one','two']},{category:'made-up'},{categoryEntry:'nails',discovery:JSON.stringify({category:'hair'})},{category:'Hair'}])expect(()=>parseExploreEntry(params,'Limassol',previewPlatformCategories)).toThrow();
 expect(parseExploreEntry({category:'nutritionists'},'Limassol',previewPlatformCategories)).toMatchObject({category:'nutritionists',city:'',district:'Limassol',cursor:null});
});
it('preserves canonical incoming constraints and resets cursors when applying patches',()=>{
 const q=marketplaceQuerySchema.parse({search:'κούρεμα',city:'Nicosia',category:'hair',service:'Cut',cursor:'old'});
 expect(applyExplorePatch(q,{maxPriceCents:1500})).toMatchObject({search:'κούρεμα',city:'Nicosia',category:'hair',service:'Cut',cursor:null,maxPriceCents:1500});
 expect(()=>parseExploreEntry({discovery:JSON.stringify({...q,dateFrom:'2026-12-01',dateTo:'2026-12-08'})},'',previewPlatformCategories)).toThrow();
});
it('uses exact integer euro cents and refuses invalid custom prices',()=>{
 expect(priceCents('15.05')).toBe(1505);expect(priceCents('15,05')).toBe(1505);expect(priceCents('')).toBeNull();
 for(const value of ['1.001','-1','abc','Infinity'])expect(()=>priceCents(value)).toThrow();
});
it('keeps seven inclusive days across year and DST boundaries',()=>{
 expect(datePreset('tomorrow','2026-12-31')).toEqual({dateFrom:'2027-01-01',dateTo:'2027-01-01'});
 expect(datePreset('week','2026-10-24')).toEqual({dateFrom:'2026-10-24',dateTo:'2026-10-25'});
 expect(datePreset('week','2026-10-19')).toEqual({dateFrom:'2026-10-19',dateTo:'2026-10-25'});
 expect(datePreset('any','2026-12-13')).toEqual({dateFrom:null,dateTo:null});
});
it('counts only nondefault applied filter groups and finds localized registered suggestions',()=>{
 expect(filterCount(marketplaceQuerySchema.parse({city:'Limassol',search:'hair'}))).toBe(0);
 expect(filterCount(marketplaceQuerySchema.parse({city:'Limassol',maxPriceCents:1500,dateFrom:'2026-12-13',dateTo:'2026-12-13',timeFrom:'09:00',timeTo:'12:00',availableOnly:true,sort:'price',district:'Mesa'}))).toBe(6);
 expect(categorySuggestions(previewPlatformCategories,'κομμω').map(c=>c.slug)).toEqual(['hair-salons']);
});

it('distinguishes region selection from an explicit municipality deep link',()=>{
 expect(parseExploreEntry({},'Limassol',previewPlatformCategories)).toMatchObject({city:'',district:'Limassol'});
 expect(parseExploreEntry({discovery:JSON.stringify({city:'Kato Polemidia',district:'Limassol'})},'Nicosia',previewPlatformCategories)).toMatchObject({city:'Kato Polemidia',district:'Limassol'});
 expect(parseExploreEntry({discovery:JSON.stringify({city:'Limassol'})},'Nicosia',previewPlatformCategories)).toMatchObject({city:'Limassol',district:''});
});
