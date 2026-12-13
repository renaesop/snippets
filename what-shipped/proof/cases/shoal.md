SHOAL | Whitespace collision | FAIL
A second space changes the label. Stable patch IDs ignore whitespace even in string data.
Expected Harbor A7 with one space. Got "Harbor  A7" (10 characters).
Target ancestor no. Matching stable patch yes. Matching verbatim patch no.
Release 83eb61f3a6787ab5f9e9ae6fb094999b94799759 contains {"separator":"  "}.
Use the value at the release tip for this test. Scope is the Harbor fixture only.
