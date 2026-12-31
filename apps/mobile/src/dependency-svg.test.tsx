import {inlineStyles} from 'react-native-svg/css';
import type {XmlAST} from 'react-native-svg';
it('preserves actual SVG CSS adapter behavior with patched selector dependencies',()=>{
 const svg:XmlAST={tag:'svg',props:{},children:[],parent:null,Tag:()=>null};
 const group:XmlAST={tag:'g',props:{},children:[],parent:svg,Tag:()=>null};
 const shape:XmlAST={tag:'path',props:{class:'ink',d:'M0 0 L2 2'},children:[],parent:group,Tag:()=>null};
 const style:XmlAST={tag:'style',props:{},children:['.ink { fill: red } g > path { stroke: blue }'],parent:svg,Tag:()=>null};
 group.children=[shape];svg.children=[style,group];inlineStyles(svg);
 expect(shape.style).toMatchObject({fill:'red',stroke:'blue'});
});
