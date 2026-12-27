import type { IconName } from './ui/bits'

/** One area of the app: what it is for, and what can be done there. */
export interface Area {
  id: string
  name: string
  icon: IconName
  /** What it is for, in one line. */
  about: string
  /** What to know first. The guide on the page shows only these. */
  points: [IconName, string][]
  /** The rest, for the help page. */
  more: string[]
  /** Whether it has a page of its own that a button can open. */
  page?: boolean
}

export const AREAS: Area[] = [
  {
    id: 'today',
    name: 'Today',
    icon: 'sun',
    about: 'What to wear today, at a glance.',
    points: [
      ['calendar', 'Today’s fit is the one you planned for today. Tap the card to turn it over and see why it suits the day.'],
      ['shuffle', '“How about this?” mixes a new fit from your own pieces. Pull the card left or right for the next, or press Use this fit to change and save it.'],
      ['check', 'Press “I’m wearing this” when you wear a fit. The app then knows what you wear most.'],
    ],
    more: [
      'The name of a fit shows for a moment when its card appears. On a computer, point at the card to see it again.',
      'Add your city, and the page shows the weather and picks fits that suit it.',
      'Birthdays and events show up here a few days before. You choose how many days in the settings, under Today.',
      'Further down are your newest pieces and your favorite fits.',
    ],
    page: true,
  },
  {
    id: 'wardrobe',
    name: 'Wardrobe',
    icon: 'hanger',
    about: 'Every piece you own, in one place.',
    points: [
      ['camera', 'Add piece takes a photo and cuts out the background for you.'],
      ['filter', 'Search, filter and sort to find a piece by color, season, brand or any other detail.'],
      ['folder', 'Collections group pieces that belong together, like a summer trip.'],
    ],
    more: [
      'Tap a piece to see its details, the fits it is in, and which of your other pieces go well with it.',
      'Insights shows what you wear most, which pieces deserve another turn, and your colors.',
      'Select several lets you mark many pieces, then collect, favorite or delete them together.',
    ],
    page: true,
  },
  {
    id: 'outfits',
    name: 'Outfits',
    icon: 'shirt',
    about: 'The fits you saved, and a calendar to plan them.',
    points: [
      ['plus', 'The plus in the menu starts a new fit. Once you save it, it is here.'],
      ['pencil', 'Tap a fit to wear, plan, change, post or share it.'],
      ['calendar', 'In the calendar, put fits on days and add birthdays and events.'],
    ],
    more: [
      'Plan the week shows seven days in a row. Drag a fit onto a day, or tap it.',
      'Fit ideas, next to an event in the calendar, shows which of your fits suit it best.',
      'Make another version, in the three dots of a fit, copies it so that you can change a piece or two.',
      'A day can have several fits, as a deck of cards. Pull the front card left or right to see the next one, or tap it to open the fit.',
    ],
    page: true,
  },
  {
    id: 'fit',
    name: 'New fit',
    icon: 'plus',
    about: 'Where you put a fit together, piece by piece.',
    points: [],
    more: [
      'Tap a part of the picture, such as the shoes, and choose a piece for it. Any order works.',
      'A top or bottoms can have a second piece, such as a jacket over a shirt. What goes well together comes first.',
      'Shuffle fills in the rest and keeps the pieces you picked yourself.',
      'Arrange lets you move, resize, turn and stack the pieces like a collage.',
      'Background gives the fit a color, a gradient, a pattern or your own photo.',
      'Undo takes back your last change, step by step.',
      'Name and save suggests names, and tags for the season and occasion.',
    ],
  },
  {
    id: 'ideas',
    name: 'Ideas',
    icon: 'bulb',
    about: 'Photos of fits you like, to build your own version of them.',
    points: [
      ['camera', 'Save a screenshot or a photo of any fit you like.'],
      ['shirt', 'Build it with my pieces keeps the photo in view while you put your version together.'],
      ['star', 'Build it as a future fit does the same with pieces you don’t own yet.'],
    ],
    more: [
      'An idea shows the fits you made from it.',
      'While you build, you can move the photo, resize it or put it behind your fit.',
      'Mark ideas as favorites, or group them in collections.',
    ],
    page: true,
  },
  {
    id: 'future',
    name: 'Future pieces',
    icon: 'star',
    about: 'Pieces you’re thinking of getting, kept apart from your wardrobe.',
    points: [
      ['plus', 'Add a piece you like, before you decide to buy it.'],
      ['shirt', 'Future fits show how it would look, also with pieces you already own.'],
      ['check', 'Bought it? “I got it!” moves it to your wardrobe.'],
    ],
    more: [
      'A piece shows what you already own that is much like it.',
      'A future fit lists what you still need and what that costs, as far as the pieces have a price.',
      'Add to To buy puts a piece on your shopping list as well.',
    ],
    page: true,
  },
  {
    id: 'buy',
    name: 'To buy',
    icon: 'bag',
    about: 'Your shopping list, with prices and a budget.',
    points: [
      ['plus', 'Add what you’re missing, with a price, a shop link or a note.'],
      ['bag', 'Set a budget, and choose which pieces count towards it.'],
      ['check', 'Tap the check on a picture when you got the piece. It moves to your wardrobe.'],
    ],
    more: [
      'Mark what you want most, and it moves to the top.',
      'A piece says so when it is the last one missing for a future fit.',
      'Share makes a picture of your list for a chat. Prices are only on it if you turn them on.',
      'Bought before keeps what you got. Put back returns a piece to the list.',
    ],
    page: true,
  },
  {
    id: 'friends',
    name: 'Friends',
    icon: 'people',
    about: 'Fits from the people you follow, and a place to ask what they think.',
    points: [
      ['people', 'Under People, find friends and follow them. Their posts then show in your feed.'],
      ['heart', 'Like, react, comment, or save a post for later.'],
      ['chat', '“Can’t decide?” shows your friends two of your fits, and they pick one.'],
    ],
    more: [
      'A ring around a friend’s picture means there is a post you haven’t opened yet.',
      'The hanger on a post shows which pieces are in the fit.',
      'You need a username before you can follow someone or post.',
    ],
    page: true,
  },
  {
    id: 'news',
    name: 'Notifications',
    icon: 'bell',
    about: 'What happened with your friends and your posts.',
    points: [],
    more: [
      'See new followers, requests, likes, reactions, comments and votes.',
      'Accept a request, follow back or reply right there.',
      'A dot on the bell means there is something new. The app shows this only while it is open.',
    ],
    page: true,
  },
  {
    id: 'profile',
    name: 'Profile',
    icon: 'person',
    about: 'Your posts, your measurements and the settings.',
    points: [
      ['pencil', 'The pencil changes your picture, name and description.'],
      ['ruler', 'The ruler keeps your sizes and measurements. Only you can see them.'],
      ['gear', 'The sliders at the top open the settings: colors, who sees your profile, sizes, backup and more.'],
    ],
    more: [
      'Posts, Liked and Saved hold your own posts and the ones you want to find again.',
      'Keep up to three posts at the top with Pin, in their three dots.',
      'How others see you shows your page through someone else’s eyes.',
    ],
    page: true,
  },
]
export const areaOf = (id?: string) => AREAS.find((a) => a.id === id)
/** The areas whose page shows a guide the first time. */
export const GUIDED = AREAS.filter((a) => a.points.length).map((a) => a.id)

/** What the signs without words mean. */
export const SIGNS: { icon: IconName; name: string; text: string }[] = [
  { icon: 'dots', name: 'Three dots', text: 'Everything else you can do with this one, such as edit or delete.' },
  { icon: 'heart', name: 'Heart', text: 'A favorite. On a friend’s post, it is a like.' },
  { icon: 'send', name: 'Paper plane', text: 'Post a fit. On a card, it means the fit is posted.' },
  { icon: 'share', name: 'Arrow out of a box', text: 'Make a picture for another chat. Nothing is posted.' },
  { icon: 'hanger', name: 'Hanger on a post', text: 'Shows the pieces in the fit.' },
  { icon: 'mark', name: 'Ribbon', text: 'Saves a friend’s post in your profile.' },
  { icon: 'move', name: 'Four arrows', text: 'Arrange the pieces of a fit yourself.' },
  { icon: 'shuffle', name: 'Crossed arrows', text: 'A new mix of your pieces.' },
  { icon: 'ruler', name: 'Ruler', text: 'Your measurements.' },
  { icon: 'gear', name: 'Sliders', text: 'The settings.' },
]

export interface Question {
  ask: string
  /** Each is a paragraph. */
  answer: string[]
}
export const QUESTIONS: { name: string; questions: Question[] }[] = [
  {
    name: 'First steps',
    questions: [
      { ask: 'Where do I start?', answer: ['Add five to ten pieces you wear a lot: a few tops, bottoms and shoes. Then press the plus in the menu and build your first fit. Today can also suggest fits from then on.'] },
      { ask: 'How do I get the app on my home screen?', answer: ['Open the menu of your browser and choose “Add to Home screen” or “Install”. On an iPhone, it is under the Share button in Safari.'] },
      { ask: 'Can I use it on my phone and my computer?', answer: ['Yes. Sign in with the same account on both, and you see the same pieces and fits.'] },
    ],
  },
  {
    name: 'Pieces and photos',
    questions: [
      { ask: 'How do I take a good photo of a piece?', answer: ['Lay it flat or hang it up in front of a plain, light background, without strong shadows. Pictures from a web shop work well too.'] },
      { ask: 'The background isn’t cut out well. What can I do?', answer: ['Open the piece, press Edit, then Touch up. There you erase leftovers or bring back parts that are missing.', 'For light edges around a piece, choose “Clean up the edges” in its three dots. You can go back to the old edges.'] },
      { ask: 'Can I add several pieces at once?', answer: ['Yes. In Wardrobe, press Add piece and choose several photos. You then go through them one by one. On a computer, you can also drop the pictures on the page.'] },
      { ask: 'My type of piece isn’t in the list.', answer: ['Press Show all types and search for it. If it isn’t there either, + New type adds your own.'] },
      { ask: 'Why do I see only men’s or only women’s types?', answer: ['That follows “My sizes” in the settings, under Sizes. Tap the chosen one again to see both.'] },
      { ask: 'What happens to my fits when I delete a piece?', answer: ['The fits stay, without that piece. Before you confirm, the app tells you which posts would go too.'] },
    ],
  },
  {
    name: 'Fits and planning',
    questions: [
      { ask: 'How does the app choose fits for me?', answer: ['It looks at colors, the season, the occasion, the weather if you added your city, and what you wore lately. It only uses pieces from your wardrobe, and no paid AI.'] },
      { ask: 'How does it count what I wear?', answer: ['Only when you say so: “I’m wearing this” on Today, “I’m wearing this today” on a fit, or “I wore this” in the calendar. Press it again to take it back.'] },
      { ask: 'How do I change where the pieces lie in a fit?', answer: ['Choose Arrange in the three dots of the fit. Drag a piece to move it, and use its corner or two fingers to resize and turn it. Reset puts everything back.'] },
    ],
  },
  {
    name: 'Getting new pieces',
    questions: [
      { ask: 'What is the difference between Future pieces and To buy?', answer: ['Future pieces is for trying things out: pieces you like, and fits made with them. To buy is your shopping list, with prices and a budget.', 'A piece can be in both. It has one page, whichever way you open it.'] },
      { ask: 'I pressed “I got it!” by mistake.', answer: ['Press Undo right away. Later, open Bought before at the end of To buy and press Put back.'] },
    ],
  },
  {
    name: 'Friends and privacy',
    questions: [
      { ask: 'Who can see my wardrobe?', answer: ['Nobody else in the app. Your pieces, measurements, to-buy list, calendar, ideas and city are never shown to others. Only a fit you post can be seen, with the type, color and brand of its pieces.'] },
      { ask: 'What does a private profile hide?', answer: ['Your posts, description and cover are only for followers you accept. Everyone signed in to the app can still find your name, username and picture. You can switch to public in the settings, under Privacy.'] },
      { ask: 'What is the difference between Post and Share?', answer: ['Post shows the fit to your followers in the app. If your profile is public, everyone signed in can see it. Share only makes a picture that you send yourself, for example in WhatsApp.'] },
      { ask: 'How can a friend join?', answer: ['The app is only for people who are invited. Ask the person who invited you to add your friend’s email address.'] },
      { ask: 'Do people know when I decline, remove or block them?', answer: ['No, the app doesn’t tell them.'] },
    ],
  },
  {
    name: 'The app and your account',
    questions: [
      { ask: 'Does it work without a connection?', answer: ['You can look around in what was loaded before. To add or change something, you need to be online.'] },
      { ask: 'How do I get the newest version?', answer: ['The app starts the newest version when you open it. If one comes out while you use it, a notice with an Update button shows up.'] },
      { ask: 'Can I keep a copy of everything?', answer: ['Yes. Backup in the settings saves your pieces, photos and fits as one file, with a page to look through them. The app can’t load a backup back in yet.'] },
      { ask: 'How do I change the colors or the sizes?', answer: ['Both are in the settings. Look has dark or light and six color themes, and Sizes has Europe, the UK and the US.'] },
      { ask: 'I forgot my password.', answer: ['Press “Forgot your password?” where you sign in, and you get a link by email. With Google, you don’t need a password here.'] },
      { ask: 'How do I delete my account?', answer: ['In the settings, under Account. This removes your login, your data and your photos for good, so download a backup first if you want to keep them.'] },
    ],
  },
]

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").replace(/[-–]/g, ' ')
/** What has all of these words somewhere in it. Without any, that is everything. */
export function searchHelp(text: string) {
  const words = plain(text).split(/\s+/).filter(Boolean)
  const has = (...parts: string[]) => {
    const all = plain(parts.join(' '))
    return words.every((w) => all.includes(w))
  }
  return {
    areas: AREAS.filter((a) => has(a.name, a.about, ...a.points.map((p) => p[1]), ...a.more)),
    signs: SIGNS.filter((s) => has(s.name, s.text)),
    groups: QUESTIONS.map((g) => ({ ...g, questions: g.questions.filter((q) => has(q.ask, ...q.answer)) })).filter((g) => g.questions.length),
  }
}
