import { useEffect, useState } from 'react'
import type { Counts, Social, Someone, Vote } from '../data/social'
import type { Post } from '../post'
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
  const counts = votes?.length ? ([chose(1).length, chose(2).length] as Counts) : undefined
  return (
    <PostSheet post={post} actions={[deletePost(post, data, onClose)]} onClose={onClose} choices={<Question post={post} counts={counts} />} talk={<Comments postId={post.id} social={social} own />}>
      {asks && votes && !votes.length && <p className="soft">Nobody has chosen yet.</p>}
      {([1, 2] as const).map((n) => chose(n).length > 0 && <p key={n} className="chose"><strong>{post.second!.names[n - 1]}</strong> <span className="soft">{names(chose(n))}</span></p>)}
      {liked.length > 0 && <p className="audience"><Icon name="heart" />Liked by {names(liked)}</p>}
    </PostSheet>
  )
}
