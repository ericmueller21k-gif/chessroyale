# The language guard measures a settled screen (Dec 18)

On #1516 and #1539 the guard failed "the same elements as English" on /settings (es small phone, pt-BR laptop, es laptop), passing on
retry: it measured 300 ms after the screen's first mark, before Settings' late parts (the sections that wait on the server) were in.
It now waits until the page's element count holds for three reads 300 ms apart. Only the wait changed; every check is the same.
The guard is Eric's (Dec 17-18), so the change waits for his OK.
