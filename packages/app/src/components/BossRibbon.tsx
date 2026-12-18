/**
 * A beaten boss's ribbon on his platform (Eric, Dec 4: "put it on that little pedestal that they sit on… wrapped almost like a banner or
 * like a ribbon… just a green like little thing on the corner"; then, of the mockups: "just the 3D on top part"): a small green band
 * lying across the left of the platform's top face, from its back rim to its front rim, with a light edge and a shaded one. It is drawn
 * in the platform's own box (the same left, top, width and height, under his figure), so nothing moves when it shows. Whether it shows:
 * `ribbonAt` (unlocks.ts). docs/decisions/2026-12-04-boss-ribbon.md.
 */
export const BossRibbon = () => (
  // (The box is the platform's, 120 wide; its top face is the ellipse at 60, 7.36, radii 60 and 7.36, which the band's ends follow.)
  <svg class="bs-ribbon" viewBox="0 0 120 19.9" aria-hidden="true" focusable="false">
    <path class="rb" d="M17.940 2.110A60 7.360 0 0 1 31.560 0.880L25.320 13.370A60 7.360 0 0 1 13.030 11.940z" />
    <path class="rb-lo" d="M29.280 1.040A60 7.360 0 0 1 31.560 0.880L25.320 13.370A60 7.360 0 0 1 23.210 13.170z" />
    <path class="rb-hi" d="M18.900 2.300 14.100 11.900" />
  </svg>
);
