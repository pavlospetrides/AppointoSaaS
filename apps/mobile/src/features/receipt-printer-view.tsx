import {useId} from 'react';
import {Platform,Pressable,StyleSheet,Text,View} from 'react-native';
import Svg,{Defs,LinearGradient,Stop,Rect,Path} from 'react-native-svg';
import type {ReceiptAppointment} from '@rantelio/domain';
import {bookingConfirmationLines} from '@rantelio/domain';

export function PrinterFill({paper=false}:{paper?:boolean}){
 const id=useId();
 return <Svg pointerEvents="none" aria-hidden={true} style={StyleSheet.absoluteFill} width="100%" height="100%"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={paper?'#f3eee2':'#2f6b52'}/><Stop offset={paper?0.4:0.46} stopColor={paper?'#fffdf8':'#1d4a38'}/><Stop offset="1" stopColor={paper?'#f7f3e8':'#143427'}/></LinearGradient></Defs><Rect width="100%" height="100%" rx={paper?0:30} fill={`url(#${id})`}/></Svg>;
}
export function PrinterHousing({phase,locale,price,tear}:{phase:'printing'|'printed'|'torn';locale:'en'|'el';price:string;tear:()=>void}){
 const el=locale==='el',status=phase==='printing'?(el?'\u0395\u03ba\u03c4\u03cd\u03c0\u03c9\u03c3\u03b7':'Printing'):phase==='printed'?(el?'\u03a4\u03c1\u03ac\u03b2\u03b7\u03be\u03b5':'Pull to tear'):(el?'\u0395\u03c5\u03c7\u03b1\u03c1\u03b9\u03c3\u03c4\u03bf\u03cd\u03bc\u03b5':'Thank you');
 return <View style={styles.housing}><PrinterFill/><View style={styles.highlight}/><View style={styles.display}><View><Text style={styles.caption}>{locale==='el'?'\u03a4\u03b9\u03bc\u03ae':'Total price'}</Text><Text style={styles.amount}>{price}</Text></View><View style={styles.status}><Text accessibilityLiveRegion="polite" style={styles.caption}>{status}</Text><View style={[styles.light,{backgroundColor:phase==='printing'?'#ffc14d':'#53e08d'}]}/></View></View>
 <Pressable accessibilityRole="button" disabled={phase!=='printed'} accessibilityState={{disabled:phase!=='printed'}} onPress={tear} style={({pressed})=>[styles.button,pressed&&{transform:[{translateY:2}]}]}><Text style={styles.buttonText}>{phase==='printed'?(locale==='el'?'\u0391\u03c0\u03bf\u03ba\u03bf\u03c0\u03ae \u03b5\u03c0\u03b9\u03b2\u03b5\u03b2\u03b1\u03af\u03c9\u03c3\u03b7\u03c2':'Tear off confirmation'):status}</Text></Pressable><View style={styles.slot}>{phase==='torn'&&<View style={{marginHorizontal:15,marginTop:5,height:7,backgroundColor:'#e9e3d4'}}/>}</View></View>;
}
export function ThermalPaper({appointment:a,locale,torn}:{appointment:ReceiptAppointment;locale:'en'|'el';torn:boolean}){
 const c=bookingConfirmationLines(a,locale),seed=[...a.reference].reduce((h,ch)=>(h*31+ch.charCodeAt(0))%9973,7);
 return <View style={styles.paper}>
 <PrinterFill paper/>{torn&&<Teeth top/>}<Text style={styles.business}>{c.business}</Text><Text style={[styles.mono,styles.center]}>{c.location}</Text><View style={styles.rows}>{c.rows.map(([label,value])=><View key={label} style={{marginVertical:4}}><Text style={[styles.mono,{fontSize:11}]}>{label}</Text><Text selectable style={[styles.mono,{fontWeight:'600'}]}>{value}</Text></View>)}</View><Text style={styles.mono}>{c.pay}</Text><Text style={styles.mono}>{c.collected}</Text>
 <Svg aria-hidden={true} height={34} width="100%" viewBox="0 0 220 34" preserveAspectRatio="none" style={{position:'relative',marginTop:16,marginBottom:8}}>{Array.from({length:55},(_,i)=><Rect key={i} x={i*4} width={[1.3,2.6,1.3,3.2,0,2][(i*13+seed+(i*i%7))%6]} height={34} fill="#2a2926"/>)}</Svg><Text style={[styles.mono,styles.center]}>RANTELIO</Text><Text style={[styles.mono,styles.center]}>{c.notice}</Text><Teeth/>
 </View>;
}
function Teeth({top=false}:{top?:boolean}){
 // Paper-coloured triangles project out of the sheet; no assumed screen background.
 return <Svg aria-hidden={true} pointerEvents="none" width="100%" height={5} viewBox="0 0 270 5" preserveAspectRatio="none" style={{position:'absolute',left:0,...(top?{top:-5}:{bottom:-5})}}><Path d={Array.from({length:30},(_,i)=>`M${i*9},${top?5:0} l4.5,${top?-5:5} l4.5,${top?5:-5} Z`).join(' ')} fill={top?'#f3eee2':'#f7f3e8'}/></Svg>;
}
export const printerStyles=StyleSheet.create({
 root:{width:'100%',maxWidth:340,alignSelf:'center',marginBottom:30},window:{marginTop:-19,paddingHorizontal:39,overflow:'hidden',paddingBottom:42},moving:{paddingBottom:6},
});
const styles=StyleSheet.create({
 housing:{zIndex:2,borderRadius:30,padding:16,paddingBottom:36,backgroundColor:'#1d4a38',boxShadow:'inset 0 1.5px 0 #ffffff61, inset 0 -3px 6px #00000066, 0 30px 44px -24px #0c2c20d9'},
 highlight:{position:'absolute',top:1,left:20,right:20,height:1,backgroundColor:'#ffffff44'},
 display:{minHeight:74,paddingHorizontal:16,paddingVertical:10,borderRadius:18,backgroundColor:'#0c1712',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,boxShadow:'inset 0 2px 7px #000000ee, 0 1px 0 #ffffff29'},
 caption:{color:'#a9cdb8',fontSize:12.5},amount:{color:'#d6fbe4',fontSize:27,lineHeight:32,fontWeight:'600',letterSpacing:-.9,fontVariant:['tabular-nums']},status:{flexDirection:'row',alignItems:'center',gap:8},light:{width:8,height:8,borderRadius:4},
 button:{marginTop:12,minHeight:50,padding:8,borderRadius:15,backgroundColor:'#f6edd9',alignItems:'center',justifyContent:'center',boxShadow:'inset 0 1px 0 #ffffff, 0 3px 0 #0e271c, 0 10px 16px -6px #00000080'},buttonText:{color:'#1d3a2d',fontSize:15.5,fontWeight:'600',textAlign:'center'},slot:{position:'absolute',left:24,right:24,bottom:13,height:11,borderRadius:6,backgroundColor:'#050b08',boxShadow:'inset 0 2px 4px #000000, 0 1px 0 #ffffff38'},
 paper:{paddingHorizontal:20,paddingTop:28,paddingBottom:32,backgroundColor:'#f7f3e8',boxShadow:'0 1px 1px #281e0a33, 0 16px 16px #281e0a33'},mono:{fontFamily:Platform.OS==='ios'?'Menlo':'monospace',fontSize:12,lineHeight:19,color:'#2a2926'},center:{textAlign:'center',marginTop:4},business:{fontSize:19,lineHeight:24,fontWeight:'700',letterSpacing:-.57,textAlign:'center',color:'#2a2926'},rows:{marginVertical:12,paddingVertical:12,borderTopWidth:1,borderBottomWidth:1,borderStyle:'dashed',borderColor:'#2a292659'},
});
