# #1277 fix round: the rider landing plays as a tease until its last move

Phone width (390 px), 30 fps, from the strip slowing down to the rider's fill (the preview page, `look=boss`, seeked frame by frame).

- `tease-back.gif`: a tease (`tier=uncommon&fischer=0&tease=back`): teeters on the rider's near edge, slides back into the box.
- `rider-landing-back.gif`: a rider landing (`rider=shopping-cart&tier=mythic&fischer=0&tease=back`): the same teeter, then it lurches on
  into the rider, and the fill and beam follow as before.
- `side-by-side-<way>.gif`: each way, the tease on the left and the rider landing on the right. They are the same up to the last move
  (checked in `crate-open.test.ts`): after `shoot`'s teeter the landing slides back into the rider, after `back`'s it lurches on into it,
  and after `miss`'s creep it tips over the edge.
