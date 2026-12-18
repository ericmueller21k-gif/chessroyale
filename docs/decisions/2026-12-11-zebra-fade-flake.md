# The walk-out's fades, read from the walk-out (Dec 11, 2026)

zebra-home.spec's walk-out check missed crew-d's fade once (PR #1372). A goon fades through the back door in 140 ms (rows 10.1 to 10.8
at 200 ms a square; Don 168 ms), and CI's software-GPU phone can go longer than that between drawn frames, so the test, which sampled what
was drawn, could step over a fade (frames 0.4 to 0.8 s apart miss one in 99.8% of runs). The call: the hook reports `out.fades`, each
figure's lowest part-solid alpha from the walk-out itself, read every 10 ms. A goon who vanishes without fading is still caught (unit test).
