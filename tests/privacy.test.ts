import { beforeAll, expect, test } from 'vitest'
import { start } from './database'

const OWNER = '00000000-0000-0000-0000-000000000001'
const FRIEND = '00000000-0000-0000-0000-000000000002'
const TEE = '00000000-0000-0000-0000-00000000000a'
const FIT = '00000000-0000-0000-0000-00000000000b'
const save = (id: string, name: string, ...pieces: string[]) => `select save_outfit('${id}', '${name}', false, array[${pieces.map((p) => `'${p}'`)}]::uuid[])`

let as: Awaited<ReturnType<typeof start>>

beforeAll(async () => {
  as = await start([OWNER, FRIEND])
  await as(OWNER, `insert into items (id, name, kind) values ('${TEE}', 'White tee', 'tee')`)
  await as(OWNER, save(FIT, 'Weekend', TEE))
  await as(OWNER, `insert into clothing_types (name, slot) values ('Cardigan', 'outer')`)
  await as(OWNER, `insert into ideas (name, photo) values ('Rainy day', '${OWNER}/b.jpg')`)
  await as(OWNER, `insert into events (day, name, kind, yearly) values ('2026-12-31', 'Sam', 'birthday', true)`)
  await as(OWNER, `insert into profiles (settings) values ('{"region":"EU"}')`)
  await as(OWNER, `insert into storage.objects (bucket_id, name) values ('clothes', '${OWNER}/a.webp')`)
})

const TABLES = ['items', 'clothing_types', 'outfits', 'ideas', 'events', 'storage.objects']

test('people see their own things', async () => {
  for (const t of TABLES) expect((await as(OWNER, `select * from ${t}`)).rows).toHaveLength(1)
})

test('another person sees and changes nothing', async () => {
  for (const t of TABLES) {
    expect((await as(FRIEND, `select * from ${t}`)).rows).toHaveLength(0)
    expect((await as(FRIEND, `update ${t} set name = 'x'`)).affectedRows).toBe(0)
    expect((await as(FRIEND, `delete from ${t}`)).affectedRows).toBe(0)
  }
})

test('nobody can add things for someone else', async () => {
  await expect(as(FRIEND, `insert into items (name, kind, user_id) values ('x', 'tee', '${OWNER}')`)).rejects.toThrow(/row-level security/)
  await expect(as(FRIEND, `insert into storage.objects (bucket_id, name) values ('clothes', '${OWNER}/b.webp')`)).rejects.toThrow(/row-level security/)
  expect((await as(FRIEND, 'select * from profiles')).rows).toHaveLength(0)
  expect((await as(FRIEND, `update profiles set settings = '{}'`)).affectedRows).toBe(0)
  await expect(as(FRIEND, `insert into profiles (user_id) values ('${OWNER}')`)).rejects.toThrow(/row-level security/)
  await expect(as(OWNER, `update items set user_id = '${FRIEND}'`)).rejects.toThrow(/row-level security/)
})

test('without a login there is no access', async () => {
  await expect(as(null, 'select * from items')).rejects.toThrow(/permission denied/)
  for (const t of ['clothing_types', 'outfits', 'outfit_items']) await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
  await expect(as(null, 'select * from profiles')).rejects.toThrow(/permission denied/)
  await expect(as(null, save(FIT, 'x'))).rejects.toThrow(/permission denied/)
  expect((await as(null, 'select * from storage.objects')).rows).toHaveLength(0)
})

test('outfits hold only your own pieces', async () => {
  expect((await as(OWNER, 'select * from outfit_items')).rows).toHaveLength(1)
  expect((await as(FRIEND, 'select * from outfit_items')).rows).toHaveLength(0)
  await expect(as(FRIEND, save('00000000-0000-0000-0000-00000000000c', 'Copycat', TEE))).rejects.toThrow(/foreign key/)
  await expect(as(FRIEND, save(FIT, 'Mine now'))).rejects.toThrow(/row-level security/)
})

test('a to-buy entry is a piece that is not owned, with a sensible amount', async () => {
  const add = (owned: boolean, toBuy: string) => as(OWNER, `insert into items (name, kind, owned, to_buy) values ('Jacket', 'jacket', ${owned}, '${toBuy}') returning id`)
  await expect(add(true, '{"amount":1,"got":0,"note":""}')).rejects.toThrow(/items_to_buy/)
  for (const bad of ['{}', '{"amount":0,"got":0,"note":""}', '{"amount":2,"got":3,"note":""}', '{"amount":2,"got":0}']) await expect(add(false, bad)).rejects.toThrow(/items_to_buy/)
  const { rows } = await add(false, '{"amount":2,"got":1,"note":"Rain","idea":true}')
  await as(OWNER, `update items set owned = true, to_buy = null where id = '${rows[0]!.id}'`)
  await as(OWNER, `delete from items where id = '${rows[0]!.id}'`)
})

test('saving again replaces the pieces, and a removed piece leaves its outfits', async () => {
  const hat = '00000000-0000-0000-0000-00000000000d'
  await as(OWNER, `insert into items (id, name, kind) values ('${hat}', 'Cap', 'cap')`)
  await as(OWNER, save(FIT, 'Sunday', hat, TEE))
  expect((await as(OWNER, 'select name from outfits')).rows).toEqual([{ name: 'Sunday' }])
  expect((await as(OWNER, 'select item_id from outfit_items order by position')).rows).toEqual([{ item_id: hat }, { item_id: TEE }])
  await as(OWNER, `delete from items where id = '${hat}'`)
  expect((await as(OWNER, 'select item_id from outfit_items')).rows).toEqual([{ item_id: TEE }])
})

test('a day holds several of your own fits, each for an event of your own, and a deleted fit leaves it', async () => {
  const other = '00000000-0000-0000-0000-00000000000e'
  const wedding = '00000000-0000-0000-0000-0000000000e1'
  const plan = (id: string, event?: string) => `insert into plans (day, outfit_id, event_id) values ('2026-12-31', '${id}', ${event ? `'${event}'` : 'null'}) on conflict (user_id, day, outfit_id) do update set event_id = excluded.event_id`
  await as(OWNER, save(other, 'Party', TEE))
  await as(OWNER, `insert into events (id, day, name) values ('${wedding}', '2026-12-31', 'Wedding')`)
  await as(OWNER, plan(FIT))
  await as(OWNER, plan(other, wedding))
  await as(OWNER, plan(other, wedding))
  expect((await as(OWNER, 'select outfit_id, event_id, worn from plans order by created_at')).rows).toEqual([{ outfit_id: FIT, event_id: null, worn: false }, { outfit_id: other, event_id: wedding, worn: false }])
  expect((await as(FRIEND, 'select * from plans')).rows).toHaveLength(0)
  expect((await as(FRIEND, 'update plans set worn = true')).affectedRows).toBe(0)
  expect((await as(FRIEND, 'delete from plans')).affectedRows).toBe(0)
  await expect(as(FRIEND, plan(other))).rejects.toThrow(/foreign key/)
  await expect(as(FRIEND, `insert into plans (user_id, day, outfit_id) values ('${OWNER}', '2027-01-01', '${other}')`)).rejects.toThrow(/row-level security/)
  await expect(as(null, 'select * from plans')).rejects.toThrow(/permission denied/)
  // Someone else's event cannot be used, not even with a fit of one's own.
  const mine = '00000000-0000-0000-0000-00000000000f'
  await as(FRIEND, `select save_outfit('${mine}', 'Mine', false, '{}'::uuid[])`)
  await expect(as(FRIEND, plan(mine, wedding))).rejects.toThrow(/foreign key/)
  await as(FRIEND, `delete from outfits where id = '${mine}'`)
  // Without its event, the fit stays on the day.
  await as(OWNER, `delete from events where id = '${wedding}'`)
  expect((await as(OWNER, `select event_id from plans where outfit_id = '${other}'`)).rows).toEqual([{ event_id: null }])
  await as(OWNER, `delete from outfits where id = '${other}'`)
  expect((await as(OWNER, 'select outfit_id from plans')).rows).toEqual([{ outfit_id: FIT }])
  await as(OWNER, 'delete from plans')
})

test('a fit keeps its note and tags when an older version of the app saves it', async () => {
  const words = async () => (await as(OWNER, `select note, tags from outfits where id = '${FIT}'`)).rows[0]
  await as(OWNER, `select save_outfit(outfit_id => '${FIT}', outfit_name => 'Weekend', is_future => false, item_ids => '{}'::uuid[], about => 'With the red bag', labels => array['Winter', 'Date'])`)
  expect(await words()).toEqual({ note: 'With the red bag', tags: ['Winter', 'Date'] })
  await as(OWNER, save(FIT, 'Weekend', TEE))
  expect(await words()).toEqual({ note: 'With the red bag', tags: ['Winter', 'Date'] })
  await as(OWNER, `select save_outfit(outfit_id => '${FIT}', outfit_name => 'Weekend', is_future => false, item_ids => array['${TEE}']::uuid[], about => '', labels => '{}'::text[])`)
  expect(await words()).toEqual({ note: '', tags: [] })
  await expect(as(OWNER, `update outfits set note = repeat('x', 501)`)).rejects.toThrow()
})

test('the photo behind a picture is stored in full or not at all', async () => {
  const set = (source: string) => as(OWNER, `update items set source = '${source}' where id = '${TEE}'`)
  await set('{"photo":"a.jpg","x":0,"y":0.1,"w":1,"h":0.5}')
  await expect(set('{"photo":"a.jpg"}')).rejects.toThrow(/items_source/)
})

test('what was worn is private, replaced as a whole, and outlives the outfit', async () => {
  const count = async (user: string) => (await as(user, 'select * from wears')).rows.length
  await as(OWNER, `select save_worn('2026-12-20', array['${TEE}']::uuid[])`)
  await as(OWNER, `select save_worn('2026-12-20', array['${TEE}', '${TEE}']::uuid[])`)
  expect([await count(OWNER), await count(FRIEND)]).toEqual([1, 0])
  await as(FRIEND, `select save_worn('2026-12-20', array[]::uuid[])`)
  await expect(as(FRIEND, `select save_worn('2026-12-20', array['${TEE}']::uuid[])`)).rejects.toThrow(/foreign key/)
  await expect(as(null, `select save_worn('2026-12-20', array[]::uuid[])`)).rejects.toThrow(/permission denied/)
  expect(await count(OWNER)).toBe(1)
  await as(OWNER, `select save_worn('2026-12-20', array[]::uuid[])`)
  expect(await count(OWNER)).toBe(0)
})

test('a background is kept with the fit, and must be an object', async () => {
  const id = '00000000-0000-0000-0000-0000000000bb'
  await as(OWNER, `select save_outfit('${id}', 'Dots', false, array['${TEE}']::uuid[], null, '{"kind":"plain","a":"#ffffff"}')`)
  expect((await as(OWNER, `select background from outfits where id = '${id}'`)).rows).toEqual([{ background: { kind: 'plain', a: '#ffffff' } }])
  expect((await as(FRIEND, `select background from outfits`)).rows).toHaveLength(0)
  await expect(as(OWNER, `update outfits set background = '[]' where id = '${id}'`)).rejects.toThrow()
  await as(OWNER, `delete from outfits where id = '${id}'`)
})

test('an arrangement is saved with a fit, and older versions of the app can still save without one', async () => {
  const layout = async () => (await as(OWNER, `select layout from outfits where id = '${FIT}'`)).rows[0]!.layout
  await as(OWNER, `select save_outfit(outfit_id => '${FIT}', outfit_name => 'Weekend', is_future => false, item_ids => '{}'::uuid[], arrangement => '[{"id":"a","x":1}]')`)
  expect(await layout()).toEqual([{ id: 'a', x: 1 }])
  await expect(as(OWNER, `update outfits set layout = '{}'`)).rejects.toThrow()
  await as(OWNER, save(FIT, 'Weekend'))
  expect(await layout()).toBeNull()
  await expect(as(null, save(FIT, 'Mine'))).rejects.toThrow()
})

test('a favorite and what was bought are saved with a piece, and only its owner can change them', async () => {
  await as(OWNER, `update items set favorite = true, bought = '{"on":"2026-12-26","price":59.9}' where id = '${TEE}'`)
  await expect(as(OWNER, `update items set bought = '{"price":5}' where id = '${TEE}'`)).rejects.toThrow(/items_bought/)
  expect((await as(FRIEND, `update items set favorite = false where id = '${TEE}'`)).affectedRows).toBe(0)
  expect((await as(OWNER, `select favorite, bought from items where id = '${TEE}'`)).rows).toEqual([{ favorite: true, bought: { on: '2026-12-26', price: 59.9 } }])
})

test('collections hold only your own pieces and ideas, and nobody else sees them', async () => {
  const [mine, looks, theirs] = ['c1', 'c2', 'c3'].map((n) => `00000000-0000-0000-0000-0000000000${n}`)
  const idea = (await as(OWNER, 'select id from ideas')).rows[0]!.id as string
  await as(OWNER, `insert into collections (id, name, holds) values ('${mine}', 'Capsule', 'pieces'), ('${looks}', 'Rain', 'ideas')`)
  await as(OWNER, `insert into collection_items (collection_id, item_id) values ('${mine}', '${TEE}')`)
  await as(OWNER, `insert into collection_ideas (collection_id, idea_id) values ('${looks}', '${idea}')`)
  await as(FRIEND, `insert into collections (id, name, holds) values ('${theirs}', 'Mine', 'pieces')`)
  for (const t of ['collection_items', 'collection_ideas']) {
    expect((await as(OWNER, `select * from ${t}`)).rows).toHaveLength(1)
    expect((await as(FRIEND, `select * from ${t}`)).rows).toHaveLength(0)
    expect((await as(FRIEND, `delete from ${t}`)).affectedRows).toBe(0)
    await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
  }
  expect((await as(FRIEND, 'select name from collections')).rows).toEqual([{ name: 'Mine' }])
  await expect(as(null, 'select * from collections')).rejects.toThrow(/permission denied/)
  expect((await as(FRIEND, `update collections set name = 'x' where id = '${mine}'`)).affectedRows).toBe(0)
  // Neither someone else's collection nor their piece can be used.
  await expect(as(FRIEND, `insert into collection_items (collection_id, item_id) values ('${mine}', '${TEE}')`)).rejects.toThrow(/foreign key|duplicate/)
  await expect(as(FRIEND, `insert into collection_items (collection_id, item_id) values ('${theirs}', '${TEE}')`)).rejects.toThrow(/foreign key/)
  await expect(as(FRIEND, `insert into collection_ideas (collection_id, idea_id) values ('${theirs}', '${idea}')`)).rejects.toThrow(/foreign key/)
  await expect(as(OWNER, `insert into collections (name, holds) values ('x', 'secrets')`)).rejects.toThrow(/check/)
  // Deleting a collection keeps what was in it.
  await as(OWNER, 'delete from collections')
  expect((await as(OWNER, 'select * from collection_items')).rows).toHaveLength(0)
  expect((await as(OWNER, `select * from items where id = '${TEE}'`)).rows).toHaveLength(1)
  await as(FRIEND, 'delete from collections')
})

test('a fit remembers the idea it was made from, and stays when the idea is deleted', async () => {
  const id = '00000000-0000-0000-0000-0000000000bc'
  const idea = '00000000-0000-0000-0000-0000000000d1'
  const from = async () => (await as(OWNER, `select idea_id from outfits where id = '${id}'`)).rows
  await as(OWNER, `insert into ideas (id, name, photo) values ('${idea}', 'Look', '${OWNER}/c.jpg')`)
  await as(OWNER, `select save_outfit(outfit_id => '${id}', outfit_name => 'Copy', is_future => false, item_ids => array['${TEE}']::uuid[], from_idea => '${idea}')`)
  await as(OWNER, save(id, 'Copy', TEE))
  expect(await from()).toEqual([{ idea_id: idea }])
  await expect(as(FRIEND, `select save_outfit(outfit_id => '00000000-0000-0000-0000-0000000000bd', outfit_name => 'x', is_future => false, item_ids => '{}'::uuid[], from_idea => '${idea}')`)).rejects.toThrow(/foreign key/)
  await as(OWNER, `delete from ideas where id = '${idea}'`)
  expect(await from()).toEqual([{ idea_id: null }])
  await as(OWNER, `delete from outfits where id = '${id}'`)
})
