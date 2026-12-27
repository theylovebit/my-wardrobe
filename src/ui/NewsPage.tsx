import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ago } from '../ago'
import type { FriendPost, News, Social } from '../data/social'
import { hasBackground, type Post } from '../post'
import { Drawn } from './bits'
import { tint } from './Cards'
import type { WardrobeData } from './data'
import { type Friendships, Requests } from './Friends'
import { OwnPostSheet } from './OwnPost'
import { FriendPostSheet } from './Person'
import { Avatar } from './Profile'

interface Props {
  data: WardrobeData
  social: Social
  friends: Friendships
  onPerson: (id: string) => void
  onFriends: () => void
}
/** What happened with friends: who wants to follow, who follows now, who said yes, and who liked a post. */
export function NewsPage({ data, social, friends, onPerson, onFriends }: Props) {
  const { news, saw, requests, problem } = friends
  const [postId, setPostId] = useState<string>()
  const [theirs, setTheirs] = useState<FriendPost>()
  /** Seeing them takes the mark away, but on this visit they still stand out. */
  const fresh = useRef(new Set<string>())
  news?.forEach((n) => n.fresh && fresh.current.add(n.id))
  useEffect(() => void saw(), [saw])
  const post = data.posts.find((p) => p.id === postId)

  const what = (n: News, post?: Post): ReactNode => {
    const name = post ? `“${post.name}”` : 'your post'
    const said = n.text && (n.text.length > 90 ? `${n.text.slice(0, 90).trim()}…` : n.text)
    if (n.kind === 'like') return <>liked {name}</>
    if (n.kind === 'comment') return <>commented on {name}: {said}</>
    if (n.kind === 'vote') return <>chose {post?.second ? `“${post.second.names[n.choice === 2 ? 1 : 0]}” in ${name}` : `a fit in ${name}`}</>
    if (n.kind === 'answer') return <>answered under their post: {said}</>
    return n.kind === 'accepted' ? 'accepted your request' : 'follows you'
  }
  /** Opens the post it is about, or whoever it is from if that is gone. */
  const open = async (n: News) => {
    if (data.posts.some((p) => p.id === n.postId)) return setPostId(n.postId)
    const post = n.kind === 'answer' ? await social.post(n.postId!).catch(() => undefined) : undefined
    if (post) setTheirs(post)
    else onPerson(n.who.id)
  }

  const row = (n: News) => {
    const liked = data.posts.find((p) => p.id === n.postId)
    return (
      <li key={n.id}>
        <button className={fresh.current.has(n.id) ? 'news fresh' : 'news'} onClick={() => void open(n)}>
          <Avatar url={n.who.photoUrl} />
          <span>
            <span><strong>{n.who.name || n.who.username}</strong> {what(n, liked)}</span>
            <span className="soft small">{ago(n.at)}</span>
          </span>
          {liked && <span className={hasBackground(liked) ? 'thumb whole' : 'thumb'} style={{ background: tint(liked.id) }}><img src={liked.photoUrl} alt="" /></span>}
        </button>
      </li>
    )
  }
  const recent = news?.filter((n) => fresh.current.has(n.id)) ?? []
  const earlier = news?.filter((n) => !fresh.current.has(n.id)) ?? []
  return (
    <div className="page newspage">
      <header className="top"><h1>Notifications</h1></header>
      {problem && <p className="problem" role="alert">{problem}</p>}
      <Requests friends={friends} social={social} onPerson={onPerson} />
      {recent.length > 0 && <section><h2>New</h2><ul>{recent.map(row)}</ul></section>}
      {earlier.length > 0 && <section>{(recent.length > 0 || requests.length > 0) && <h2>Earlier</h2>}<ul>{earlier.map(row)}</ul></section>}
      {data.items && !requests.length && (data.profile.username ? news && !news.length : true) && (
        <div className="center">
          <Drawn pieces={['pullover', 'beanie', 'sneakers']} />
          <p className="soft">Nothing yet. When someone wants to follow you, accepts your request, or likes, answers or comments on one of your posts, you see it here.</p>
          <button className="main" onClick={onFriends}>Find friends</button>
        </div>
      )}
      {post && <OwnPostSheet key={post.id} post={post} data={data} social={social} onClose={() => setPostId(undefined)} />}
      {theirs && <FriendPostSheet key={theirs.id} post={theirs} social={social} onChange={setTheirs} onPerson={() => onPerson(theirs.by.id)} onClose={() => setTheirs(undefined)} />}
    </div>
  )
}
