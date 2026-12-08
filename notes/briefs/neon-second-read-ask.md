# Neon's second read: what we ask (Eric, Dec 7 ~8 p.m. Central)

Goes at the top of the second audit file, once the default and lights-rules helpers are merged into claude/world-engine.

**Focus: optimization.** Not only "is each finding fixed": look for where we were lacking. Examples of the kind of waste Eric means:
- shadows or lights built and never seen; work for things off screen;
- things redrawn or re-uploaded every frame that didn't change;
- memory leaks: what's made on entering the town, a shop or a room, and never let go;
- the GPU asked for more than a pixel-art town needs.

**Then the engine itself.** Criticize the world engine as an engine, not only the town on it. If we built something new on it (a new
building, a bigger map, a dungeon), would that be seamless, efficient by default, or would we run into problems? Where in the
structure would the next world hit a wall: ownership of GPU objects, culling and batching, uploads, lighting, picking, loading?

Ranked list as before: file and line, what's wrong, its cost (measured or read), the fix, its risk; pixel changes in their own section.
