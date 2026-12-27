import { useEffect, useState } from 'react'
import { type Counts, FACES, type FriendPost, type Social, type Someone, type Vote } from '../data/social'
import { factsOf, type Post } from '../post'
import { findType } from '../wardrobe'
import { Icon } from './bits'
import { Comments } from './Comments'
import type { WardrobeData } from './data'
import { deletePost, pinPost, PostSheet } from './Posts'
import { Question } from './Question'
import { OwnReacts, PostedBy } from './Reacts'

const names = (all: Someone[]) => all.map((w) => w.name || w.username).join(', ')

interface Props {
  post: Post
  data: WardrobeData
  social: Social
  /** A comment to show first. */
  lit?: string
  onChange?: (p: FriendPost) => void
  onClose: () => void
}
/** One of the person's own posts, with who liked it, what people chose and what they say. */
export function OwnPostSheet({ post, data, social, lit, onChange, onClose }: Props) {
  const [full, setFull] = useState<FriendPost>()
  const [liked, setLiked] = useState<Someone[]>([])
  const [reactions, setReactions] = useState<Awaited<ReturnType<Social['reactionsOn']>>>([])
  const [votes, setVotes] = useState<{ who: Someone; choice: Vote }[]>()
  const asks = !!post.second
  useEffect(() => {
    social.post(post.id).then(setFull, () => {})
    social.likedBy(post.id).then(setLiked, () => {})
    social.reactionsOn(post.id).then(setReactions, () => {})
    if (asks) social.votesOn(post.id).then(setVotes, () => {})
  }, [post.id, asks, social])
  const change = (p: FriendPost) => {
    setFull(p)
    onChange?.(p)
  }
  const chose = (n: Vote) => votes?.filter((v) => v.choice === n).map((v) => v.who) ?? []
  /** For questions from before they kept their pieces: what the fit of that name has now. */
  const inFit = (name: string) => {
    const fits = data.outfits.filter((o) => !o.future && o.name === name)
    return fits.length === 1 ? data.items!.filter((i) => fits[0]!.pieces.includes(i.id)).map((i) => factsOf({ type: findType(data.types, i.kind).name, color: i.details.Color, brand: i.details.Brand })) : []
  }
  const counts = votes?.length ? ([chose(1).length, chose(2).length] as Counts) : undefined
  return (
    <PostSheet
      post={post}
      by={<PostedBy who={{ ...data.profile, username: data.profile.username ?? '' }} name="You" at={post.created_at} />}
      actions={[pinPost(post, data), deletePost(post, data, onClose)]}
      onClose={onClose}
      choices={asks && <Question post={post} counts={counts} pieces={[inFit(post.second!.names[0]), inFit(post.second!.names[1])]} />}
      marks={full && <OwnReacts post={full} social={social} onChange={change} />}
      talk={<Comments postId={post.id} social={social} own lit={lit} onLoad={(all) => full && change({ ...full, comments: all.length, latest: all.slice(-2) })} />}
    >
      {asks && votes && !votes.length && <p className="soft">Nobody has chosen yet.</p>}
      {([1, 2] as const).map((n) => chose(n).length > 0 && <p key={n} className="chose"><strong>{post.second!.names[n - 1]}</strong> <span className="soft">{names(chose(n))}</span></p>)}
      {liked.length > 0 && <p className="audience"><Icon name="heart" />Liked by {names(liked)}</p>}
      {FACES.map((f) => {
        const all = reactions.filter((r) => r.face === f.id).map((r) => r.who)
        return all.length > 0 && <p key={f.id} className="audience"><span aria-label={f.name} role="img">{f.face}</span>{names(all)}</p>
      })}
    </PostSheet>
  )
}
