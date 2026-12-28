# Round 15 (in progress)

## Mouse: spacing by drag
Right-press where the group should stop, then:
- **Pull back** (down the screen): spreads out, up to 39 m apart. They face away from the pull, like a drawn bow.
- **Push forward** (up the screen): closes up, as tight as the hulls allow.
- **Sideways or diagonal**: usual 13 m spacing, facing along the drag, as before.
- **Alt held, or one unit selected**: facing only, in any direction.
- A drag that clearly bends is still a route. Easing a straight drag back and forth is not a bend.

The direction is read on the screen, not from the line of travel, so falling back and spreading out still faces the enemy ahead.
The spacing belongs to that one order; a plain right-click uses the usual 13 m. The full map keeps facing only, since up on it is north.

Code: `stance` in `src/ui/route.ts`, `gap` on an order, `layout` in `src/sim/formation.ts`. The computer sides do not use it.
