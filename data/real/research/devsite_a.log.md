# devsite_a coverage log — developer official websites (leads_0) — 2026-12-12

Method: WebSearch / domain probing to find official site; robots.txt + terms/ToU check (paths /terms, /terms-of-use, /terms-and-conditions, /disclaimer, /privacy-policy, /legal and footer links) before collecting; curl at <=1 req/s with default UA. Leads file used for names only.

| # | Lead | Site | robots / ToU | Result |
|---|------|------|--------------|--------|
| 1 | A. Shridhar Group (A Shridhar Infracon LLP) | https://ashridhar.com | robots allows all incl. ClaudeBot; /terms forbids "To copy, scrape, extract, or commercially exploit website content without permission" | SKIPPED by policy (ToU) |
