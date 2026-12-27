import { useEffect, useState } from 'react'
import type { Counts, Social, Someone, Vote } from '../data/social'
import { factsOf, type Post } from '../post'
import { findType } from '../wardrobe'
import { Icon } from './bits'
import { Comments } from './Comments'
import type { WardrobeData } from './data'
import { deletePost, PostSheet } from './Posts'
import { Question } from './Question'

const names = (all: Someone[]) => all.map((w) => w.name || w.username).join(', ')

/** One of the person's own posts, with who liked it, what people chose and what they say. */
export function OwnPostSheet({ post, data, social, onClose }: { post: Post; data: WardrobeData; social: Social; onClose: () => void }) {
  const [liked, setLiked] = useState<Someone[]>([])
  const [votes, setVotes] = useState<{ who: Someone; choice: Vote }[]>()
  const asks = !!post.second
  useEffect(() => {
    social.likedBy(post.id).then(setLiked, () => {})
    if (asks) social.votesOn(post.id).then(setVotes, () => {})
  }, [post.id, asks, social])
  const chose = (n: Vote) => votes?.filter((v) => v.choice === n).map((v) => v.who) ?? []
  /** For questions from before they kept their pieces: what the fit of that name has now. */
  const inFit = (name: string) => {
    const fits = data.outfits.filter((o) => !o.future && o.name === name)
    return fits.length === 1 ? data.items!.filter((i) => fits[0]!.pieces.includes(i.id)).map((i) => factsOf({ type: findType(data.types, i.kind).name, color: i.details.Color, brand: i.details.Brand })) : []
  }
  const counts = votes?.length ? ([chose(1).length, chose(2).length] as Counts) : undefined
  return (
    <PostSheet post={post} actions={[deletePost(post, data, onClose)]} onClose={onClose} choices={<Question post={post} counts={counts} pieces={post.second ? [inFit(post.second.names[0]), inFit(post.second.names[1])] : undefined} />} talk={<Comments postId={post.id} social={social} own />}>
      {asks && votes && !votes.length && <p className="soft">Nobody has chosen yet.</p>}
      {([1, 2] as const).map((n) => chose(n).length > 0 && <p key={n} className="chose"><strong>{post.second!.names[n - 1]}</strong> <span className="soft">{names(chose(n))}</span></p>)}
      {liked.length > 0 && <p className="audience"><Icon name="heart" />Liked by {names(liked)}</p>}
    </PostSheet>
  )
}
