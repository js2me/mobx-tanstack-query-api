---
"mobx-tanstack-query-api": patch
---

Keep abort signals out of cached query keys and reusable mutation inputs. Queries and infinite queries can now refetch after cancellation when `requestParams` is provided. Explicit request signals still take precedence.
