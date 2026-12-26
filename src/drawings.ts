// Simple drawings that stand in for a piece until it has a photo.
import type { Slot } from './wardrobe'

type Draw = (color: string, dark: string, light: string) => string
type Drawing = [width: number, height: number, draw: Draw]

/** Mixes two #rrggbb colors. */
const mix = (a: string, b: string, k: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')

const TEE='M70 28Q100 50 130 28L160 40 193 90 164 106 152 88V186Q100 193 48 186V88L36 106 7 90 40 40Z';
const LONG='M70 28Q100 48 130 28L156 39Q171 50 175 84L188 172 163 177 151 100V188Q100 194 49 188V100L37 177 12 172 25 84Q29 50 44 39Z';
const LEGS='M34 8H126L136 66 144 252H99L82 92H78L61 252H16L24 66Z';
const SHORTS='M34 8H126L146 122 90 128 80 82 70 128 14 122Z';
const p=(d:string,f:string,x='')=>`<path d="${d}" fill="${f}" ${x}/>`;
const ln=(d:string,s:string,w=2,x='')=>`<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const two=(s:string,dx:number,dy:number)=>`<g transform="translate(${dx} ${dy})">${s}</g>${s}`;
const DRAWINGS: Record<string, Drawing> = {
tee:[200,200,(c,d)=>p(TEE,c)+p('M152 88V186Q138 190 122 191 138 140 134 66L160 40 193 90 164 106Z',d,'opacity=".45"')+ln('M70 28Q100 50 130 28M75 35Q100 57 125 35',d,2.5)+ln('M48 88L52 70M152 88L148 70',d)],
shirt:[200,200,(c,d,l)=>p(LONG,c)+p('M151 100V188Q136 192 120 192 136 140 132 60L156 39Q171 50 175 84L188 172 163 177Z',d,'opacity=".4"')+p('M70 28L84 22H116L130 28 112 56 100 42 88 56Z',l)+ln('M70 28L88 56 100 42 112 56 130 28M100 42V192M49 100L53 78M151 100L147 78M14 160L38 165M186 160L162 165',d)+[66,92,118,144,170].map(y=>`<circle cx="105" cy="${y}" r="2.6" fill="${d}"/>`).join('')+ln('M116 80H138V100Q127 108 116 100Z',d)],
hoodie:[200,200,(c,d,l)=>p('M66 34Q62 4 100 4T134 34Q124 60 100 62 76 60 66 34Z',d)+p(LONG,c)+p('M151 100V188Q136 192 120 192 136 140 132 60L156 39Q171 50 175 84L188 172 163 177Z',d,'opacity=".4"')+p('M64 34Q70 10 100 12T136 34Q126 62 100 66 74 62 64 34Z',c)+p('M78 34Q82 22 100 22T122 34Q114 52 100 54 86 52 78 34Z',mix(d,'#000000',.25))+ln('M90 60V96M110 60V90',l,3)+ln('M68 170L78 130H122L132 170ZM49 180Q100 186 151 180M49 100L53 78M151 100L147 78',d,2.5)],
jacket:[200,200,(c,d,l)=>{const h=p('M68 24L88 40 80 194Q60 195 42 190V100L33 180 6 174 21 82Q26 46 44 36Z',c)+p('M68 24L88 40 85 92 62 58Z',l)+ln('M88 40L80 194M42 100L47 78M50 178L80 182M9 162L35 167M52 96L74 98 73 122 63 128 52 121Z',d,2.4);return(p('M68 24H132L118 192H82Z',mix(d,'#000000',.35)))+`${h}<g transform="matrix(-1 0 0 1 200 0)">${h}${p('M68 24L88 40 80 194Q60 195 42 190V100L33 180 6 174 21 82Q26 46 44 36Z',d,'opacity=".3"')}</g>`+[70,98,126,154].map(y=>`<circle cx="80" cy="${y}" r="2.8" fill="${l}"/>`).join('')}],
coat:[200,240,(c,d,l)=>{const h=p('M66 24L88 46 78 236Q56 237 34 232L42 100 33 184 5 178 20 82Q25 46 44 36Z',c)+p('M66 24L88 46 84 112 54 66 66 58 52 50Z',l)+ln('M88 46L78 236M42 100L47 78M46 170L70 173M9 166L34 171',d,2.4);return(p('M66 24H134L120 234H80Z',mix(d,'#000000',.35)))+h+`<g transform="matrix(-1 0 0 1 200 0)">${h}${p('M66 24L88 46 78 236Q56 237 34 232L42 100 33 184 5 178 20 82Q25 46 44 36Z',d,'opacity=".3"')}</g>`+[130,160].map(y=>`<circle cx="76" cy="${y}" r="4" fill="${d}"/>`).join('')}],
pants:[160,260,(c,d,l)=>p(LEGS,c)+p('M108 8H126L136 66 144 252H122Z',d,'opacity=".4"')+p('M34 8H126L128 22H32Z',mix(c,d,.5))+ln('M32 22H128M80 22V92M40 24Q44 46 27 50M120 24Q116 46 133 50M80 60Q92 58 92 24',l,1.8)+ln('M17 240H61M99 240H143',l,1.8)+[50,110].map(x=>`<path d="M${x} 7V24" stroke="${d}" stroke-width="5"/>`).join('')],
shorts:[160,140,(c,d,l)=>p(SHORTS,c)+p('M108 8H126L146 122 120 125Z',d,'opacity=".4"')+ln('M32 22H128M80 22V82M42 24L30 52M118 24L130 52M16 112L71 118M89 118L144 112',d)+ln('M74 22L70 42M86 22L90 42',l,3)],
belt:[160,40,(c,d)=>`<rect x="4" y="12" width="152" height="16" rx="4" fill="${c}"/>`+ln('M8 16H152M8 24H152',d,1.2)+`<rect x="66" y="7" width="28" height="26" rx="5" fill="none" stroke="#d9b45b" stroke-width="5"/><path d="M80 20H94" stroke="#d9b45b" stroke-width="4"/>`],
keychain:[80,90,(c,d)=>ln('M12 10Q8 62 40 62T66 12',c,5,'stroke-dasharray="1 8"')+`<circle cx="40" cy="66" r="9" fill="none" stroke="${d}" stroke-width="3"/>`+p('M36 74H46V88H36Z',c)],
sneakers:[180,100,(c,d)=>two(p('M8 50Q20 58 34 40L46 28 66 48Q88 60 106 62 120 66 120 78H8Z',c)+p('M8 50Q20 58 30 44L36 76H8Z',d,'opacity=".55"')+p('M6 75H121Q123 88 112 88H14Q5 88 6 75Z','#ffffff',`stroke="${d}" stroke-width="1.5"`)+ln('M50 44L60 36M58 51L68 43M67 56L76 49',mix(d,'#000000',.2),3)+ln('M40 74Q58 74 72 58',d,3),50,-10)],
boots:[180,120,(c,d,l)=>two(p('M20 8H66L68 58Q104 62 112 84L113 98H18Q22 50 20 8Z',c)+p('M20 8H34L38 98H18Q22 50 20 8Z',d,'opacity=".6"')+p('M16 97H115V110H52V106H46V112H16Z',mix(d,'#000000',.45))+ln('M58 22H68M59 34H69M60 46H70M20 16H66',l,3),52,-4)],
clogs:[180,90,(c,d)=>two(p('M8 52Q34 60 44 40 72 20 104 44 122 58 118 74H12Q6 66 8 52Z',c)+p('M10 73H119Q120 84 108 84H20Q9 84 10 73Z',d)+[[72,44],[86,44],[78,56],[93,56],[104,58]].map(q=>`<circle cx="${q[0]}" cy="${q[1]}" r="3.6" fill="${d}"/>`).join('')+ln('M46 40Q24 26 12 50',d,6),52,-6)],
cap:[140,90,(c,d)=>p('M22 62Q20 12 66 12T112 60Z',c)+p('M66 12Q112 14 112 60L84 61Q86 26 66 12Z',d,'opacity=".4"')+p('M60 60Q112 50 136 70 132 80 118 76 88 68 22 68V60Z',d)+ln('M66 12Q46 26 46 61M66 12Q86 26 84 61',d)+`<circle cx="66" cy="11" r="4" fill="${d}"/>`],
beanie:[140,100,(c,d,l)=>p('M26 68Q20 10 70 10T114 68Z',c)+p('M70 10Q120 12 114 68H92Q96 28 70 10Z',d,'opacity=".4"')+`<rect x="20" y="62" width="100" height="28" rx="9" fill="${mix(c,l,.4)}"/>`+ln('M36 66V86M50 66V86M64 66V86M78 66V86M92 66V86M106 66V86',d)],
glasses:[140,60,(c)=>p('M10 14H62Q64 48 38 48T10 14ZM78 14H130Q128 48 102 48T78 14Z',mix(c,'#8a7bd0',.15))+ln('M10 14H62Q64 48 38 48T10 14ZM78 14H130Q128 48 102 48T78 14ZM62 20Q70 14 78 20',c,5)+ln('M20 22L32 40M88 22L100 40','#ffffff',3,'opacity=".35"')],
scarf:[90,170,(c,d,l)=>p('M10 26Q45-6 80 26 84 48 62 54L70 158H40L38 58Q8 52 10 26Z',c)+p('M22 28Q45 12 68 28 45 44 22 28Z',d)+ln('M41 84H65M42 100H66M42 132H68M42 142H69',l,5)+ln('M43 158V168M51 158V168M59 158V168M67 158V168',c,3)],
watch:[70,100,(c,d)=>p('M23 4H47L49 34H21ZM21 66H49L47 96H23Z',c)+`<circle cx="35" cy="50" r="22" fill="${d}"/><circle cx="35" cy="50" r="17" fill="#fff"/>`+ln('M35 39V50L43 54','#222222',3)],
ring:[70,70,(c,d,l)=>`<ellipse cx="35" cy="42" rx="21" ry="20" fill="none" stroke="${d}" stroke-width="8"/><ellipse cx="35" cy="40" rx="21" ry="20" fill="none" stroke="${c}" stroke-width="6"/><rect x="24" y="11" width="22" height="14" rx="4" fill="${l}" stroke="${d}"/>`],
necklace:[80,90,(c,d)=>ln('M12 8Q10 66 40 68T68 8',d,6,'stroke-dasharray="1 7"')+ln('M12 8Q10 66 40 68T68 8',c,3.5,'stroke-dasharray="1 7"')+`<circle cx="40" cy="76" r="8" fill="${c}" stroke="${d}" stroke-width="2"/>`],
pullover:[200,200,(c,d)=>p(LONG,c)+p('M151 100V188Q136 192 120 192 136 140 132 60L156 39Q171 50 175 84L188 172 163 177Z',d,'opacity=".4"')+ln('M70 28Q100 48 130 28M66 34Q100 60 134 34',d,3)+[78,96,114,132,150].map(y=>ln(`M58 ${y}l7 6 7-6 7 6 7-6 7 6 7-6 7 6 7-6 7 6 7-6 7 6`,d,2,'opacity=".6"')).join('')+ln('M49 178Q100 184 151 178M15 160L39 165M185 160L161 165M49 100L53 78M151 100L147 78',d,2.5)],
socks:[90,110,(c,d,l)=>two(p('M22 6H50V58Q52 70 34 86 18 100 8 90 0 80 10 70 22 60 22 46Z',c)+p('M22 6H50V18H22Z',d)+p('M8 90Q0 80 10 70L24 86Q14 96 8 90Z',d)+ln('M22 26H50M22 33H50',l,3),32,6)],
bag:[90,110,(c,d)=>ln('M28 44Q26 6 45 6T62 44',d,5)+p('M12 40H78L84 104H6Z',c)+p('M64 40H78L84 104H66Z',d,'opacity=".4"')+ln('M28 62H60M28 74H50',d,4)],
backpack:[120,150,(c,d,l)=>ln('M44 22Q44 4 60 4T76 22',d,6)+`<rect x="4" y="76" width="112" height="54" rx="16" fill="${d}"/><rect x="14" y="16" width="92" height="130" rx="28" fill="${c}"/>`+p('M86 16Q106 20 106 46V118Q106 146 78 146 94 90 86 16Z',d,'opacity=".35"')+`<rect x="26" y="82" width="68" height="50" rx="12" fill="${c}" stroke="${d}" stroke-width="2.4"/>`+ln('M26 98H94M22 62Q60 48 98 62',d,2.4)+ln('M34 98V110M90 60V72',l,4)],
headphones:[130,140,(c,d,l)=>ln('M24 92Q12 10 65 10T106 92',d,12)+ln('M24 92Q12 10 65 10T106 92',c,7)+`<rect x="8" y="74" width="34" height="58" rx="17" fill="${c}"/><rect x="88" y="74" width="34" height="58" rx="17" fill="${c}"/><rect x="32" y="78" width="14" height="50" rx="7" fill="${d}"/><rect x="84" y="78" width="14" height="50" rx="7" fill="${d}"/>`+ln('M17 90V112M113 90V112',l,3)],
bracelet:[110,70,(c,d,l)=>`<ellipse cx="55" cy="35" rx="44" ry="25" fill="none" stroke="${d}" stroke-width="11"/><ellipse cx="55" cy="35" rx="44" ry="25" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="round" stroke-dasharray="0.1 13.6"/><circle cx="55" cy="60" r="7" fill="${l}" stroke="${d}" stroke-width="2"/>`],
pin:[80,80,(c,d,l)=>p('M40 4L49 28 74 24 56 42 70 64 45 56 34 78 30 53 5 50 27 37 18 13Z',c)+p('M40 4L49 28 74 24 56 42 70 64 45 56 40 40Z',d,'opacity=".35"')+`<circle cx="39" cy="41" r="9" fill="${l}" stroke="${d}" stroke-width="2"/>`],
wallet:[120,90,(c,d,l)=>`<rect x="6" y="10" width="108" height="72" rx="10" fill="${c}"/>`+p('M6 60V72Q6 82 16 82H104Q114 82 114 72V60Z',d,'opacity=".35"')+ln('M14 18H106M14 74H106',l,1.8,'stroke-dasharray="5 4"')+`<path d="M114 34H82Q70 34 70 46T82 58H114Z" fill="${d}"/><circle cx="84" cy="46" r="4.5" fill="${l}"/>`],
gloves:[130,120,(c,d)=>two(p('M12 112V70L4 48Q2 40 9 39T19 46L24 56V16Q24 9 31 9T38 16V10Q38 3 45 3T52 10V15Q52 9 58 9T64 16V24Q65 18 71 18T77 26V74L70 112Z',c)+p('M14 96H72L70 112H12Z',d)+ln('M38 18V48M51 18V48M64 26V50',d,2),48,4)],
tie:[60,170,(c,d,l)=>p('M18 4H42L38 28H22Z',d)+p('M22 28H38L52 138 30 166 8 138Z',c)+ln('M17 70L42 50M13 104L47 78M12 138L51 112',l,5)],
};

const FOR_SLOT: Record<Slot, string> = { head: 'cap', base: 'tee', outer: 'jacket', bottom: 'pants', shoes: 'sneakers', socks: 'socks', accessories: 'bag' }

const COLORS: [RegExp, string][] = [
  [/black|preto/, '#38343c'], [/white|cream|branco/, '#f7f5f0'], [/gr[ea]y|silver|cinza/, '#9296a1'], [/navy/, '#2f4270'], [/denim/, '#4a74b0'],
  [/blue|azul/, '#5b8fd6'], [/olive|khaki/, '#737a45'], [/green|verde/, '#3f8f6b'], [/red|burgundy|vermelho/, '#cf4036'], [/pink|rosa/, '#ef8fae'],
  [/orange|laranja/, '#ee7a2e'], [/yellow|gold|amarelo/, '#f0c03a'], [/purple|violet|roxo/, '#8c5a94'], [/beige|sand|tan|camel|bege/, '#d9bd8b'], [/brown|castanho|marrom/, '#8a5430'],
]

/** SVG markup built only from the fixed shapes and colors above, never from anything typed in. */
export function drawing(kind: string, slot: Slot, colorName = '', align: 'top' | 'center' | 'bottom' = 'center'): string {
  const [w, h, draw] = DRAWINGS[kind] ?? DRAWINGS[FOR_SLOT[slot]]!
  const color = COLORS.find(([name]) => name.test(colorName.toLowerCase()))?.[1] ?? '#9d93a3'
  return `<svg viewBox="-3 -3 ${w + 6} ${h + 6}" preserveAspectRatio="xMidY${{ top: 'Min', center: 'Mid', bottom: 'Max' }[align]}" aria-hidden="true">${draw(color, mix(color, '#1a1030', 0.38), mix(color, '#ffffff', 0.5))}</svg>`
}
