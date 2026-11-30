import { describe,expect,it } from 'vitest';
import { palettes } from './index';
const luminance = (hex:string) => {
  const values = [1,3,5].map(index => parseInt(hex.slice(index,index + 2),16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return values[0]! * .2126 + values[1]! * .7152 + values[2]! * .0722;
};
const contrast = (a:string,b:string) => { const values = [luminance(a),luminance(b)].sort((x,y) => y-x); return (values[0]! + .05) / (values[1]! + .05); };
describe('semantic text contrast', () => {
  for (const [theme,palette] of Object.entries(palettes)) {
    it(`${theme}: normal and muted text remain readable on all surfaces`, () => {
      for (const background of [palette.background,palette.surface,palette.soft]) {
        for (const foreground of [palette.text,palette.muted,palette.accent,palette.danger,palette.success]) expect(contrast(foreground,background)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(palette.onAccent,palette.accent)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${theme}: control boundaries remain distinguishable`, () => {
      for (const background of [palette.background,palette.surface,palette.soft]) expect(contrast(palette.controlBorder,background)).toBeGreaterThanOrEqual(3);
    });
  }
});
