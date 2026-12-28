# The "chat off" test says what the chat asked when it fails

Main's run on 536bdc13: 12 s after Bo turned chat on, none of the lines already said had come; the retry passed.

- **Not reproduced:** 186 times off and on in the page under CPU load (the held question, the save and the notice in random orders) and 9
  runs of the test itself. Every one got its lines.
- **What gives the same page:** Bo's first question after the tap left unanswered on purpose. It's given up after 10 s and asked again 5 s
  later. A dropped connection or a 500 is over in 6 s. Why a question would go unanswered on CI isn't known.
- **The call:** no fix without a cause. The test records each question, its answer and the log, and a failure prints them.
