import { useEffect, useRef, useState } from 'react'
import { ago } from '../ago'
import type { News, Social } from '../data/social'
import { Drawn } from './bits'
import { tint } from './Cards'
import type { WardrobeData } from './data'
import { type Friendships, LikedBy, Requests } from './Friends'
import { PostSheet } from './Posts'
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
  /** Seeing them takes the mark away, but on this visit they still stand out. */
  const fresh = useRef(new Set<string>())
  news?.forEach((n) => n.fresh && fresh.current.add(n.id))
  useEffect(() => void saw(), [saw])
  const post = data.posts.find((p) => p.id === postId)

  const row = (n: News) => {
    const liked = data.posts.find((p) => p.id === n.postId)
    return (
      <li key={n.id}>
        <button className={fresh.current.has(n.id) ? 'news fresh' : 'news'} onClick={() => (liked ? setPostId(liked.id) : onPerson(n.who.id))}>
          <Avatar url={n.who.photoUrl} />
          <span>
            <span><strong>{n.who.name || n.who.username}</strong> {n.kind === 'like' ? <>liked {liked ? `“${liked.name}”` : 'your post'}</> : n.kind === 'accepted' ? 'accepted your request' : 'follows you'}</span>
            <span className="soft small">{ago(n.at)}</span>
          </span>
          {liked && <span className="thumb" style={{ background: tint(liked.id) }}><img src={liked.photoUrl} alt="" /></span>}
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
          <p className="soft">Nothing yet. When someone wants to follow you, accepts your request or likes one of your posts, you see it here.</p>
          <button className="main" onClick={onFriends}>Find friends</button>
        </div>
      )}
      {post && <PostSheet post={post} onClose={() => setPostId(undefined)}><LikedBy postId={post.id} social={social} /></PostSheet>}
    </div>
  )
}
