import { beforeAll, expect, test } from 'vitest'
import { start } from './database'

// One person with a profile, and everyone who might look at it.
const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`
const [ANA, FOLLOWER, STRANGER, REMOVED, BLOCKED, ASKED] = [1, 2, 3, 4, 5, 6].map(id) as [string, string, string, string, string, string]
const NAMES: Record<string, string> = { [ANA]: 'ana', [FOLLOWER]: 'follower', [STRANGER]: 'stranger', [REMOVED]: 'removed', [BLOCKED]: 'blocked', [ASKED]: 'asked' }
const POST = id(9)
let as: Awaited<ReturnType<typeof start>>

const count = async (user: string, from: string) => (await as(user, `select * from ${from}`)).rows.length
const follow = (from: string, to: string) => as(from, `insert into follows (followed, accepted) values ('${to}', true)`)
/** How much of Ana's profile someone sees: card, bio, post, picture of her, picture of the post. */
const sees = async (user: string) => [
  await count(user, `people where user_id = '${ANA}'`),
  await count(user, `bios where user_id = '${ANA}'`),
  await count(user, `posts where user_id = '${ANA}'`),
  await count(user, `storage.objects where name = '${ANA}/face.jpg'`),
  await count(user, `storage.objects where name = '${ANA}/post.webp'`),
]
const setPublic = (on: boolean) => as(ANA, `update people set is_public = ${on}`)

beforeAll(async () => {
  as = await start(Object.keys(NAMES))
  for (const [user, name] of Object.entries(NAMES)) await as(user, `select save_profile('${name}', 'About ${name}', null, '${name}', ${user === ANA ? `'${ANA}/face.jpg'` : 'null'}, false)`)
  for (const file of ['face.jpg', 'post.webp', 'unused.webp']) await as(ANA, `insert into storage.objects (bucket_id, name) values ('shared', '${ANA}/${file}')`)
  await as(ANA, `insert into storage.objects (bucket_id, name) values ('clothes', '${ANA}/post.webp')`)
  await as(ANA, `insert into posts (id, name, photo) values ('${POST}', 'Weekend', '${ANA}/post.webp')`)
  await as(ANA, `update profiles set settings = '{"body":{"waist":80}}'`)
  await as(ANA, `insert into items (name, kind) values ('Secret tee', 'tee')`)
  for (const user of [FOLLOWER, REMOVED, BLOCKED, ASKED]) await follow(user, ANA)
  await as(ANA, `update follows set accepted = true where follower in ('${FOLLOWER}', '${REMOVED}', '${BLOCKED}')`)
  await as(ANA, `delete from follows where follower = '${REMOVED}'`)
  await as(ANA, `insert into blocks (blocked) values ('${BLOCKED}')`)
})

test('a private profile shows its card to everyone, and the rest only to accepted followers', async () => {
  expect(await sees(ANA)).toEqual([1, 1, 1, 1, 2])
  expect(await sees(FOLLOWER)).toEqual([1, 1, 1, 1, 1])
  for (const user of [STRANGER, REMOVED, ASKED]) expect(await sees(user)).toEqual([1, 0, 0, 1, 0])
  expect(await sees(BLOCKED)).toEqual([0, 0, 0, 0, 0])
})

test('only whoever blocked someone finds them in the list of blocked people', async () => {
  const names = async (who: string) => (await as(who, 'select username from blocked_people()')).rows
  expect(await names(ANA)).toEqual([{ username: 'blocked' }])
  expect(await names(BLOCKED)).toEqual([])
})

test('a public profile shows its posts to everyone but blocked people', async () => {
  await setPublic(true)
  for (const user of [FOLLOWER, STRANGER, REMOVED]) expect(await sees(user)).toEqual([1, 1, 1, 1, 1])
  expect(await sees(BLOCKED)).toEqual([0, 0, 0, 0, 0])
  // Whoever was waiting got their answer, and stays when the profile is private again.
  await setPublic(false)
  expect(await sees(ASKED)).toEqual([1, 1, 1, 1, 1])
  expect(await sees(STRANGER)).toEqual([1, 0, 0, 1, 0])
})

test('the wardrobe, measurements and other files stay private for everyone', async () => {
  await setPublic(true)
  for (const user of [FOLLOWER, STRANGER, BLOCKED]) {
    expect(await count(user, `profiles where user_id = '${ANA}'`)).toBe(0)
    expect(await count(user, 'items')).toBe(0)
    expect(await count(user, `storage.objects where bucket_id = 'clothes' or name like '%unused%'`)).toBe(0)
  }
  await setPublic(false)
})

test('nobody can use someone else’s file, name or post', async () => {
  // Pointing at a file would open it to others, so it has to be one's own.
  await expect(as(FOLLOWER, `insert into posts (name, photo) values ('x', '${ANA}/unused.webp')`)).rejects.toThrow(/posts_/)
  await expect(as(FOLLOWER, `update people set photo = '${ANA}/unused.webp' where user_id = '${FOLLOWER}'`)).rejects.toThrow(/people_/)
  await expect(as(FOLLOWER, `insert into posts (user_id, name, photo) values ('${ANA}', 'x', '${ANA}/x.webp')`)).rejects.toThrow(/row-level security/)
  await expect(as(FOLLOWER, `insert into storage.objects (bucket_id, name) values ('shared', '${ANA}/x.webp')`)).rejects.toThrow(/row-level security/)
  for (const t of ['people', 'bios', 'posts']) {
    expect((await as(FOLLOWER, `delete from ${t} where user_id = '${ANA}'`)).affectedRows).toBe(0)
    expect((await as(FOLLOWER, `update ${t} set user_id = user_id where user_id = '${ANA}'`)).affectedRows).toBe(0)
  }
  await expect(as(STRANGER, `update people set username = 'ana' where user_id = '${STRANGER}'`)).rejects.toThrow(/unique/)
  for (const bad of ['ab', 'Ana', 'a b c', 'x'.repeat(21)]) await expect(as(STRANGER, `update people set username = '${bad}' where user_id = '${STRANGER}'`)).rejects.toThrow(/people_username/)
})

test('nobody can let themselves in', async () => {
  await follow(STRANGER, ANA)
  expect((await as(STRANGER, 'select accepted from follows')).rows).toEqual([{ accepted: false }])
  expect((await as(STRANGER, 'update follows set accepted = true')).affectedRows).toBe(0)
  await expect(as(STRANGER, `update follows set follower = '${STRANGER}'`)).rejects.toThrow(/permission denied/)
  await expect(as(STRANGER, `insert into follows (follower, followed) values ('${ANA}', '${STRANGER}')`)).rejects.toThrow(/row-level security/)
  await expect(follow(BLOCKED, ANA)).rejects.toThrow(/row-level security/)
  await expect(follow(ANA, BLOCKED)).rejects.toThrow(/row-level security/)
  expect(await sees(STRANGER)).toEqual([1, 0, 0, 1, 0])
})

test('people cannot find out who follows or blocks whom', async () => {
  expect(await count(REMOVED, 'follows')).toBe(0)
  expect(await count(FOLLOWER, 'follows')).toBe(1)
  expect(await count(BLOCKED, 'blocks')).toBe(0)
  expect(await count(ANA, 'blocks')).toBe(1)
  await expect(as(BLOCKED, `insert into blocks (blocker, blocked) values ('${ANA}', '${FOLLOWER}')`)).rejects.toThrow(/row-level security/)
})

test('unblocking does not bring the follow back', async () => {
  await as(ANA, 'delete from blocks')
  expect(await sees(BLOCKED)).toEqual([1, 0, 0, 1, 0])
  await as(BLOCKED, `insert into blocks (blocked) values ('${ANA}')`)
  expect(await sees(BLOCKED)).toEqual([0, 0, 0, 0, 0])
  expect(await count(ANA, `people where user_id = '${BLOCKED}'`)).toBe(0)
})

test('without a login there is nothing to see', async () => {
  for (const t of ['people', 'bios', 'posts', 'follows', 'blocks']) await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
  await expect(as(null, `select save_profile('x', '', null, 'someone', null, true)`)).rejects.toThrow(/permission denied/)
  expect((await as(null, 'select * from storage.objects')).rows).toHaveLength(0)
})

test('likes are seen by the author only, and only for posts one can see', async () => {
  const like = (user: string, table = 'likes') => as(user, `insert into ${table} (post_id) values ('${POST}')`)
  for (const table of ['likes', 'saves']) {
    await like(FOLLOWER, table)
    for (const user of [STRANGER, BLOCKED]) await expect(like(user, table)).rejects.toThrow(/row-level security/)
    await expect(as(FOLLOWER, `insert into ${table} (user_id, post_id) values ('${ASKED}', '${POST}')`)).rejects.toThrow(/row-level security/)
  }
  await like(ASKED)
  expect(await count(ANA, 'likes')).toBe(2)
  expect(await count(FOLLOWER, 'likes')).toBe(1)
  expect(await count(STRANGER, 'likes')).toBe(0)
  expect((await as(ANA, `delete from likes where user_id = '${ASKED}'`)).affectedRows).toBe(0)
  // Posting a fit again changes the same post: it gets the newest time, and its likes stay. Nobody else can do that.
  const change = `update posts set caption = 'Again', created_at = 'now' where id = '${POST}' returning created_at > now() - interval '1 minute' as fresh`
  expect((await as(FOLLOWER, change)).rows).toEqual([])
  expect((await as(ANA, change)).rows).toEqual([{ fresh: true }])
  expect(await count(ANA, 'likes')).toBe(2)
  // Who saved a post is nobody's business, not even the author's.
  expect(await count(ANA, 'saves')).toBe(0)
})

test('saved posts and favorites show to followers only, and only when switched on', async () => {
  const fit = id(8)
  await as(ANA, `select save_outfit('${fit}', 'Weekend', false, '{}')`)
  await as(ANA, `update outfits set favorite = true where id = '${fit}'`)
  await as(ANA, `update posts set outfit_id = '${fit}' where id = '${POST}'`)
  await as(ANA, `insert into saves (post_id) values ('${POST}')`)
  const shown = async (user: string) => [await count(user, `saves where user_id = '${ANA}'`), await count(user, `favorite_posts('${ANA}')`)]
  expect(await shown(ANA)).toEqual([1, 1])
  expect(await shown(FOLLOWER)).toEqual([0, 0])
  await as(ANA, 'update people set show_saved = true, show_favorites = true')
  expect(await shown(FOLLOWER)).toEqual([1, 1])
  await setPublic(true)
  for (const user of [REMOVED, BLOCKED]) expect(await shown(user)).toEqual([0, 0])
  await setPublic(false)
  await expect(as(FOLLOWER, `update posts set outfit_id = '${fit}' where user_id = '${FOLLOWER}'; insert into posts (name, photo, outfit_id) values ('x', '${FOLLOWER}/a.webp', '${fit}')`)).rejects.toThrow()
  await as(ANA, `delete from outfits where id = '${fit}'`)
  expect(await count(ANA, 'posts')).toBe(1)
})

test('someone’s saved posts do not open the way to a third person’s private posts', async () => {
  const other = id(7)
  await as(FOLLOWER, `insert into posts (id, name, photo) values ('${other}', 'Private', '${FOLLOWER}/p.webp')`)
  await follow(ANA, FOLLOWER)
  await as(FOLLOWER, 'update follows set accepted = true')
  await as(ANA, `insert into saves (post_id) values ('${other}')`)
  expect(await count(ANA, `saves where post_id = '${other}'`)).toBe(1)
  // Asked follows Ana but not the author of what she saved.
  expect(await count(ASKED, `follows where followed = '${ANA}' and accepted`)).toBe(1)
  expect(await count(ASKED, `saves where user_id = '${ANA}'`)).toBe(1)
  expect(await count(ASKED, `posts where id = '${other}'`)).toBe(0)
})

test('when a follow was asked for and answered is set by the database', async () => {
  const [LEO, MIA] = [REMOVED, STRANGER]
  const tie = async () => (await as(LEO, `select accepted, answered_at, created_at > now() as later from follows where follower = '${LEO}' and followed = '${MIA}'`)).rows[0]
  await as(LEO, `insert into follows (followed, created_at, answered_at) values ('${MIA}', '2099-01-01', '2099-01-01')`)
  expect(await tie()).toEqual({ accepted: false, answered_at: null, later: false })
  await expect(as(LEO, `update follows set answered_at = now()`)).rejects.toThrow(/permission denied/)
  await as(MIA, `update follows set accepted = true where follower = '${LEO}'`)
  expect((await tie())?.answered_at).toBeInstanceOf(Date)
  await expect(as(LEO, `insert into likes (post_id, created_at) values ('${POST}', '2099-01-01')`)).rejects.toThrow(/permission denied/)
  // How far someone has read is nobody else's business.
  await as(MIA, `insert into profiles (user_id, seen_news) values ('${MIA}', now()) on conflict (user_id) do update set seen_news = excluded.seen_news`)
  expect(await count(LEO, `profiles where user_id = '${MIA}'`)).toBe(0)
})
