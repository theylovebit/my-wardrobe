import type { Slot } from './wardrobe'

/** Everything the app knows about one built-in type of clothing. */
interface Entry {
  id: string
  name: string
  slot: Slot
  /** How common it is among men and among women, from 1 to 100. Nothing means it is usually not made for them. */
  men: number
  women: number
  /** The basic type it behaves like: for its drawing, its sizes, and what it goes with. */
  like: string
  /** The heading it is under when all types are shown. */
  group: string
  /** Other names to find it by. */
  also: string
  flags: string[]
}

/*
 * One line per type: [id:]name | how common for men | and for women | what it is like | flags | other names.
 * Flags: cold and warm are the weather it is for, a number is how dressy it is from -2 to 2, "under" is only worn below something else,
 * and "rare" keeps it out of shuffled fits, because it is for sleeping, swimming, snow or a costume party.
 * The numbers are estimates from December 2026. They only decide the order, and nobody gets to see them.
 */
const LINES: Record<Slot, Record<string, string>> = {
  head: {
    Hair: `Hair tie or scrunchie|0|82|scrunchie|0
      Hair clip|0|62|clip|0
      Claw clip|0|60|clip|0
      Hair bow|0|22|bow|0.3
      Hair ribbon|0|18|bow|0.3
      Flower crown|0|3|bow|rare
      Tiara|0|2|bow|rare,2`,
    Caps: `Baseball cap|80|56|cap||hat
      Snapback cap|48|14|cap
      Dad cap|46|36|cap
      Trucker cap|40|16|cap
      Fitted cap|32|8|cap
      Running cap|28|20|cap|-2
      Five-panel cap|20|7|cap
      Flat cap|18|0|cap|0.3
      Visor|12|14|cap|warm
      Newsboy cap|11|9|cap|0.3
      Military cap|9|0|cap
      Baker boy cap|0|10|cap|0.3`,
    'Knit and winter': `beanie:Beanie|72|66|beanie|cold
      Pom-pom beanie|26|42|beanie|cold
      Fisherman beanie|22|0|beanie|cold
      Balaclava|14|9|beanie|cold
      Trapper hat|9|7|beanie|cold
      Ear warmer headband|8|22|beanie|cold
      Ear muffs|6|14|beanie|cold
      Faux fur hat|0|6|beanie|cold,0.5`,
    Hats: `Bucket hat|34|32|hat|-0.5
      Straw hat|20|38|hat|warm
      Sun hat|18|44|hat|warm
      Fedora|12|13|hat|1
      Cowboy hat|11|10|hat|rare
      Boonie hat|10|0|hat|warm,-1
      Panama hat|9|9|hat|warm,0.7
      Trilby|7|0|hat|0.7
      Beret|5|18|beanie|0.5
      Bowler hat|2|0|hat|rare
      Top hat|1|1|hat|rare
      Floppy hat|0|24|hat|warm
      Cloche hat|0|3|hat|1
      Pillbox hat|0|1|hat|rare,1.5
      Fascinator|0|7|hat|rare,2|wedding`,
    'Wraps and headbands': `Bandana|22|24|beanie|-0.5
      Headband|14|46|beanie|-1
      Durag|12|2|beanie
      Sweatband|10|0|beanie|-2
      Turban|8|6|beanie|0
      Keffiyeh|7|0|beanie|0
      Kippah|4|0|beanie|0
      Hijab or headscarf|0|24|beanie|0
      Knotted headband|0|20|beanie|0
      Head wrap|0|14|beanie|0
      Bonnet|0|13|beanie|rare|sleep
      Veil|0|3|beanie|rare,2|wedding`,
    '': `cap:Hat or cap|0|0|cap|old`,
  },
  base: {
    'T-shirts and tops': `tee:T-shirt|98|96|tee||tee
      Graphic T-shirt|80|62|tee||tee
      Long-sleeve T-shirt|68|72|tee||longsleeve tee
      Gym T-shirt|58|0|tee|-2|sport tee
      tank:Tank top|50|80|tank||sleeveless
      Oversized T-shirt|44|54|tee||tee
      Sports jersey|42|16|tee|-1.5
      V-neck T-shirt|40|54|tee||tee
      Football shirt|36|0|tee|-1.5|soccer jersey
      Henley|28|14|tee
      Thermal top|26|24|tee|cold,-1|underwear
      Turtleneck|24|40|pullover|cold,0.7|roll neck
      Compression top|20|0|tee|-2|sport
      Muscle tee|18|0|tank|-1
      Mock neck top|16|20|pullover
      Rash guard|8|0|tee|rare|swim surf
      crop:Crop top|4|48|crop||cropped t-shirt
      Mesh top|3|14|tee|0.5
      Sheer top|2|14|tee|0.5
      Latex top|1|1|tee|rare
      Camisole|0|58|tank|0.3|cami
      Sports bra|0|60|crop|rare,-2|gym
      Gym top|0|52|tank|-2|sport
      Bikini top|0|50|crop|rare,warm|swim beach
      Fitted T-shirt|0|50|tee
      Ribbed top|0|42|tank|0
      Bralette|0|32|crop|rare
      Satin top|0|26|tank|1
      Baby tee|0|24|crop|-0.3
      Halter top|0|24|tank|warm,0.5
      Off-shoulder top|0|24|crop|0.5
      Wrap top|0|24|blouse|0.7
      Lace top|0|22|blouse|1
      Tube top|0|22|crop|warm,0|bandeau
      Puff-sleeve top|0|20|blouse|0.7
      One-shoulder top|0|18|crop|0.5
      Peplum top|0|14|blouse|1
      Backless top|0|13|crop|1
      Sequin top|0|11|tank|1.5|party
      Kimono top|0|10|blouse|0.5
      Leather top|0|4|tank|0.5
      Fishnet top|0|3|tee|rare`,
    Shirts: `shirt:Shirt|74|60|shirt||button-up button-down
      Dress shirt|72|0|shirt|1.5|formal
      polo:Polo|70|24|polo||polo shirt
      Short-sleeve button-up|52|0|shirt|warm|shirt
      Oxford shirt|48|0|shirt|1
      Flannel shirt|46|28|shirt|-0.3|checked
      Linen shirt|34|30|shirt|warm
      Denim shirt|27|26|shirt|0
      Overshirt|26|0|shirt|0
      Cuban collar shirt|21|0|shirt|warm,0
      Hawaiian shirt|20|0|shirt|warm,-0.5
      Rugby shirt|13|0|polo|-0.7
      Grandad collar shirt|11|0|shirt
      Tunic or kurta|9|28|shirt|0.5
      Silk shirt|5|0|shirt|1
      Leather shirt|1|0|shirt|0.5`,
    'Sweaters and hoodies': `hoodie:Hoodie|88|74|hoodie||hoody
      Sweatshirt|78|70|pullover|-0.7
      pullover:Pullover|66|82|pullover||crewneck sweater jumper knit
      Zip-up hoodie|64|50|hoodie||hoody
      Fleece|44|38|pullover|cold,-1
      Quarter-zip|38|24|pullover|0
      V-neck sweater|36|40|pullover|0.7|pullover jumper
      Track top|32|20|hoodie|-1.5|sport
      Cable-knit sweater|24|34|pullover|cold|pullover jumper
      blouse:Blouse|0|78|blouse
      corset:Corset|0|16|corset
      bodysuit:Bodysuit|0|34|bodysuit
      Cropped sweater|0|28|pullover
      Cropped hoodie|0|24|hoodie`,
  },
  outer: {
    Jackets: `jacket:Jacket|70|64|jacket||casual jacket
      Puffer jacket|56|56|jacket|cold|down
      Denim jacket|47|58|jacket||jeans jacket
      Windbreaker|42|26|jacket|-0.7
      Bomber jacket|36|22|jacket
      Leather jacket|34|36|jacket
      vest:Vest|28|28|vest||gilet puffer vest
      Softshell jacket|26|0|jacket|-1
      Shacket|19|24|jacket||shirt jacket
      Biker jacket|16|24|jacket||leather
      Varsity jacket|15|9|jacket|-0.5|college
      Field jacket|13|0|jacket
      Ski jacket|12|10|jacket|rare,cold|snow
      Harrington jacket|11|0|jacket
      Corduroy jacket|10|0|jacket
      Shearling jacket|9|10|jacket|cold
      Cropped jacket|0|24|jacket
      Kimono jacket|0|11|cardigan|0.5`,
    Coats: `Winter coat|66|72|coat|cold
      Raincoat|45|46|coat|0
      coat:Coat|40|50|coat|cold
      Parka|32|30|coat|cold,0
      Overcoat|27|0|coat|cold,1
      Wool coat|25|40|coat|cold,1
      Peacoat|14|12|coat|cold
      Trench coat|14|34|coat|0.7
      Duffle coat|7|7|coat|cold
      Poncho|3|10|coat|0
      Fur coat|2|0|coat|cold,1
      Cape|1|5|coat|rare
      Teddy coat|0|22|coat|cold,0
      Faux fur coat|0|15|coat|cold,1`,
    'Blazers and cardigans': `Suit jacket|50|24|blazer|2|formal
      blazer:Blazer|46|54|blazer
      cardigan:Cardigan|30|74|cardigan
      Suit vest|17|14|vest|2|waistcoat formal
      Sweater vest|12|18|vest|0.5
      Tuxedo jacket|8|2|blazer|rare,2|formal
      Shrug or bolero|0|11|cardigan|0.7`,
  },
  full: {
    Dresses: `dress:Dress|0|74|dress
      Summer dress|0|68|dress|warm,0.3|sundress
      Midi dress|0|54|dress
      Maxi dress|0|52|dress
      Little black dress|0|50|dress|1.7|lbd
      Mini dress|0|44|dress
      Wrap dress|0|32|dress
      Cocktail dress|0|30|dress|2|party
      Formal gown|0|30|dress|rare,2|ball evening
      Shirt dress|0|28|dress|0.7
      Sweater dress|0|28|dress|cold,0.5|knit
      T-shirt dress|0|28|dress|0
      Bodycon dress|0|26|dress|1.3
      Slip dress|0|24|dress|1.2
      Abaya|0|9|robe|0
      Kaftan|0|8|robe|0.3
      Sari|0|9|dress|1
      Latex dress|0|1|dress|rare`,
    'Suits, sets and one-pieces': `Full suit|52|0|set|2|formal costume
      Tracksuit|38|26|set|-1.5|sport
      Tuxedo|8|0|set|rare|formal
      overalls:Overalls|7|18|overalls||dungarees
      Traditional robe or thobe|6|0|robe|0
      Boiler suit|5|6|jumpsuit|-1
      set:Matching set|5|30|set||two-piece
      jumpsuit:Jumpsuit|0|34|jumpsuit
      romper:Romper|1|22|romper|warm|playsuit
      swimsuit:Swimsuit|0|56|swimsuit|rare,warm|bikini
      Pantsuit|0|18|set|1.7|formal
      Catsuit|0|4|jumpsuit|0.5`,
  },
  bottom: {
    'Tights and stockings': `Tights|0|56|leggings|under,0.3|pantyhose nylons
      Sheer stockings|0|24|leggings|under,1
      Fishnet tights|0|9|leggings|under,0.3`,
    Jeans: `jeans:Jeans|84|84|jeans
      Straight jeans|82|68|jeans
      Regular jeans|80|0|jeans
      Slim jeans|70|44|jeans
      Black jeans|66|64|jeans
      Relaxed jeans|48|0|jeans
      Baggy jeans|40|34|jeans
      Skinny jeans|38|60|jeans
      Tapered jeans|36|0|jeans
      Ripped jeans|28|30|jeans|-0.5
      Wide-leg jeans|22|48|jeans
      Bootcut jeans|18|34|jeans
      Flared jeans|5|28|jeans
      High-waisted jeans|0|70|jeans
      Mom jeans|0|42|jeans
      Boyfriend jeans|0|28|jeans
      Cropped jeans|0|28|jeans
      White jeans|0|24|jeans
      Jeggings|0|28|jeans
      Low-rise jeans|0|16|jeans`,
    Pants: `pants:Pants|72|70|pants||casual trousers
      Chinos|64|24|pants|0.5|trousers
      Dress pants|60|54|pants|1.7|formal trousers
      Khakis|50|0|pants|0.3|trousers
      Suit pants|50|28|pants|2|formal trousers
      Cargo pants|46|26|pants|-0.7
      Work pants|28|0|pants|-0.7
      Linen pants|26|32|pants|warm
      Drawstring pants|24|0|pants|-0.5
      Hiking pants|20|14|pants|-1.5
      Corduroy pants|18|13|pants
      Pleated pants|18|16|pants|1
      Wide-leg pants|17|46|pants
      Carpenter pants|15|0|pants|-0.5
      Cropped pants|11|34|pants
      Plaid pants|10|11|pants||checked
      Parachute pants|9|10|pants|-0.7
      Flared pants|4|22|pants
      Harem pants|3|6|pants
      Leather pants|3|6|pants|0.5
      Latex pants|1|1|pants|rare
      Velvet pants|1|3|pants|1
      Cigarette pants|0|20|pants|1
      Faux leather pants|0|18|pants|0.5
      Palazzo pants|0|18|pants|0.5
      Culottes|0|12|pants|0.5
      Paperbag pants|0|11|pants|0.3
      Satin pants|0|9|pants|1`,
    Shorts: `shorts:Shorts|78|62|shorts||casual
      Gym shorts|68|42|shorts|-2|sport
      Swim shorts|60|0|shorts|rare|trunks beach
      Chino shorts|46|0|shorts|-0.3
      Cargo shorts|42|9|shorts
      Sweat shorts|40|28|shorts|-1.3
      Denim shorts|38|56|shorts
      Basketball shorts|36|0|shorts|-2|sport
      Bermuda shorts|34|20|shorts
      Running shorts|34|28|shorts|-2|sport
      Board shorts|26|0|shorts|rare|swim beach
      Jorts|18|14|shorts||long baggy denim shorts
      Linen shorts|18|22|shorts|-0.3
      Cycling or biker shorts|9|38|shorts|-2|sport biker
      Leather shorts|1|4|shorts
      High-waisted shorts|0|40|shorts
      Skort|0|20|miniskirt|0
      Tailored shorts|0|18|shorts|0.7
      Hot pants|0|9|shorts`,
    'Sport and lounge': `Sweatpants|78|68|pants|-1.3
      Joggers|70|58|pants|-1.2
      Pajama pants|54|62|pants|rare|pyjama sleep
      Track pants|50|26|pants|-1.5|sport
      leggings:Leggings|0|84|leggings
      Running tights|14|28|leggings|-2|sport
      Compression leggings|13|0|leggings|-2|sport
      Ski pants|10|8|pants|rare,cold|snow
      Tearaway pants|5|0|pants|-2|sport
      Yoga pants|0|56|leggings|-1.7|sport
      Flared leggings|0|24|leggings`,
    Skirts: `Sarong|4|14|skirt|rare,warm|beach
      Kilt|2|0|skirt|rare
      skirt:Skirt|0|62|skirt
      miniskirt:Mini skirt|0|40|miniskirt
      Midi skirt|0|44|skirt
      Maxi skirt|0|38|skirt
      Denim skirt|0|36|miniskirt|0
      A-line skirt|0|30|skirt
      Pencil skirt|0|28|skirt|1.3
      Pleated skirt|0|28|skirt
      Satin skirt|0|24|skirt|1
      Skater skirt|0|20|miniskirt|0
      Tennis skirt|0|18|miniskirt|-0.7
      Wrap skirt|0|18|skirt|0.3
      Leather or faux leather skirt|0|14|miniskirt|0.7
      Cargo skirt|0|6|skirt|-0.5
      Tulle skirt|0|6|skirt|1
      Latex skirt|0|1|miniskirt|rare`,
  },
  shoes: {
    Heels: `heels:Heels|0|49|heels||pumps stilettos
      Pumps|0|42|heels
      Block heels|0|40|heels|1.3
      Strappy heels|0|32|heels|warm
      Wedges|0|32|heels|warm,0.7
      Stilettos|0|26|heels
      Kitten heels|0|24|heels|1.5
      Slingbacks|0|20|heels|1.5
      Platform heels|0|18|heels
      Heeled mules|0|16|heels|1.2
      Peep-toe heels|0|13|heels|warm
      Clear heels|0|5|heels`,
    Sneakers: `sneakers:Sneakers|92|88|sneakers||casual trainers
      Running shoes|76|74|sneakers|-1.5|sport
      White sneakers|66|70|sneakers|-0.2
      Retro sneakers|42|40|sneakers
      Canvas sneakers|40|42|sneakers
      Training shoes|40|34|sneakers|-2|gym sport
      High-top sneakers|38|24|sneakers
      Slip-on sneakers|30|38|sneakers
      Skate shoes|28|14|sneakers|-0.8
      Basketball shoes|26|7|sneakers|-1.5|sport
      Football boots|22|6|sneakers|rare|soccer cleats
      Chunky sneakers|20|28|sneakers
      Tennis shoes|16|16|sneakers|-1.5|sport
      Trail shoes|14|10|sneakers|-1.5|hiking
      Barefoot shoes|4|4|sneakers
      Platform sneakers|3|28|sneakers
      Wedge sneakers|0|5|sneakers`,
    'Smart shoes and flats': `Dress shoes|60|0|loafers|2|formal
      Oxfords|36|13|loafers|2|formal
      loafers:Loafers|34|34|loafers
      Derby shoes|30|0|loafers|1.7
      Brogues|22|9|loafers|1.5
      Penny loafers|18|0|loafers
      Boat shoes|17|7|loafers|0.3
      Moccasins|14|14|loafers|0
      Monk strap shoes|9|0|loafers|1.8
      Tassel loafers|9|0|loafers
      Driving shoes|8|0|loafers|0.7
      Patent leather shoes|7|0|loafers|2
      flats:Flats|0|52|flats||ballet
      Ballet flats|0|48|flats
      Mary Janes|0|24|flats|1
      Pointed flats|0|24|flats|1
      Chunky loafers|0|18|loafers|1
      D’Orsay flats|0|5|flats|1`,
    Boots: `boots:Boots|59|70|boots
      Hiking boots|34|24|boots|-1.3
      Work boots|32|7|boots|-0.6
      Chelsea boots|28|32|boots|0.7
      Winter boots|28|34|boots|cold|snow
      Lace-up boots|22|24|boots
      Chukka boots|18|0|boots|0.4
      Rain boots|18|28|boots|rare|wellies
      Combat boots|15|30|boots|-0.3
      Desert boots|14|0|boots|0.2
      Cowboy boots|10|18|boots
      Biker boots|6|14|boots
      Sheepskin boots|5|28|boots|cold,-1
      Heeled boots|4|42|boots|1
      Ankle boots|0|66|boots|0.5
      Knee-high boots|0|40|boots|0.7
      Over-the-knee boots|0|16|boots|1
      Platform boots|0|14|boots|0.3
      Sock boots|0|9|boots|1
      Thigh-high boots|0|6|boots|1`,
    'Open and easy': `Slippers|55|62|clogs|rare|house
      Flip-flops|48|52|sandals|warm,-1.3|beach
      Slides|46|44|sandals|warm,-1.3
      sandals:Sandals|42|72|sandals|warm
      Crocs|30|32|clogs
      Sport sandals|16|16|sandals|warm,-1.3
      wooden:Clogs|12|20|clogs|-0.5
      Water shoes|11|11|clogs|rare|swim
      Espadrilles|8|22|flats|warm,0
      Fisherman sandals|6|0|sandals|warm
      Mules|6|20|clogs|0.3
      Wooden clogs|1|1|clogs|rare
      clogs:Crocs or slippers|0|0|clogs|old
      Platform sandals|0|24|sandals|warm,0.3
      Gladiator sandals|0|12|sandals|warm
      Jelly shoes|0|6|sandals|warm,-1`,
  },
  socks: { Socks: `socks:Socks|90|90|socks
      Thigh-high socks|0|11|socks|0.3` },
  accessories: {
    'Jewelry and watches': `watch:Watch|70|60|watch
      ring:Ring|30|64|ring
      necklace:Necklace|30|70|necklace||chain
      bracelet:Bracelet|28|62|bracelet
      earrings:Earrings|20|78|earrings
      pin:Brooch or pin|15|14|pin`,
    'Glasses and headphones': `Sunglasses|76|80|glasses|warm
      glasses:Glasses|62|64|glasses
      headphones:Headphones|45|42|headphones
      Sports sunglasses|14|12|glasses|-1.5
      Ski goggles|7|6|glasses|rare,cold|snow`,
    'Bags and small things': `wallet:Wallet|65|60|wallet
      backpack:Backpack|60|48|backpack
      bag:Bag|40|50|bag
      keychain:Keychain|25|24|keychain
      shoulderbag:Shoulder bag|22|70|shoulderbag||crossbody
      handbag:Handbag|0|80|handbag||purse`,
    'Belts, scarves and gloves': `belt:Belt|72|54|belt
      scarf:Scarf|45|68|scarf|cold
      gloves:Gloves|40|46|gloves|cold
      tie:Tie|38|2|tie
      Neck gaiter|14|11|scarf|cold,-1|buff
      Silk scarf|3|26|scarf|1`,
  },
}

const slug = (name: string) => name.toLowerCase().replace(/’/g, '').replace(/[^a-z0-9]+/g, '-')
export const CATALOG: Entry[] = Object.entries(LINES).flatMap(([slot, groups]) =>
  Object.entries(groups).flatMap(([group, lines]) =>
    lines.split('\n').map((line) => {
      const [title, men, women, like, flags = '', also = ''] = line.trim().split('|') as [string, string, string, string, string?, string?]
      const [id, name] = title.includes(':') ? (title.split(':') as [string, string]) : [slug(title), title]
      return { id, name, slot: slot as Slot, men: Number(men), women: Number(women), like, group, also, flags: flags.split(',') }
    }),
  ),
)
const BY_ID = new Map(CATALOG.map((e) => [e.id, e]))

/** The basic type that one behaves like, such as "jeans" for baggy jeans. Types that a person added are their own. */
export const familyOf = (kind: string) => BY_ID.get(kind)?.like ?? kind
export const groupOf = (kind: string) => BY_ID.get(kind)?.group
const has = (kind: string, flag: string) => !!BY_ID.get(kind)?.flags.includes(flag)
/** Types that only make sense when it is cold, or when it is warm. Everything like shorts or sandals is for warm days. */
export const isCold = (kind: string) => has(kind, 'cold')
export const isWarm = (kind: string) => has(kind, 'warm') || familyOf(kind) === 'shorts'
/** For sleeping, swimming, snow or a costume party, so nobody wants it in a surprise fit. */
export const isRare = (kind: string) => has(kind, 'rare')
/** From -2 for sports to 2 for a wedding, if this type differs from what it is like. */
export const dressiness = (kind: string) => BY_ID.get(kind)?.flags.filter((f) => /^-?\d/.test(f)).map(Number)[0]

export type Wearer = 'men' | 'women' | undefined
/** How early a type is offered. Without a choice of sizes, both count the same. */
export function commonness(id: string, who: Wearer): number {
  const { men, women } = BY_ID.get(id) ?? { men: 0, women: 0 }
  return who === 'men' ? men : who === 'women' ? women : (men + women) / 2
}
/** Types that were split into more exact ones. Pieces that have them keep them. */
export const isOld = (id: string) => has(id, 'old')
/** Whether a type is usually only made for the others. */
export const isForOthers = (id: string, who: Wearer) => !!who && BY_ID.has(id) && !commonness(id, who)
/** Made in women's sizes, whatever the person wears otherwise. */
export const isWomens = (id: string) => isForOthers(id, 'men') && !isOld(id)
/** Worn below something else, such as tights. */
export const isUnder = (kind: string) => has(kind, 'under')
/** Words to search in, so that "t-shirt", "t shirt" and "tshirt" all find a T-shirt. */
export function searchable(text: string): string {
  const low = text.toLowerCase()
  return `${low} ${low.replace(/[-’']/g, ' ')} ${low.replace(/[-’']/g, '')}`
}
/** Whether a type is what someone is looking for, by any of its names. */
export function isCalled(id: string, name: string, text: string): boolean {
  const names = searchable(`${name} ${BY_ID.get(id)?.also ?? ''} ${groupOf(id) ?? ''}`)
  return text.toLowerCase().replace(/[-’']/g, ' ').split(/\s+/).every((word) => names.includes(word))
}
