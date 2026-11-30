---
title: "collapser: 2,000 identical gRPC requests, one backend call"
date: 2026-12-01
description: "A Go sidecar that collapses concurrent identical unary gRPC requests into a single backend call, and why a cancelled caller must not kill shared work."
tags: [go, grpc, kubernetes, istio]
slug: collapser
draft: true
---

> Stand-in post assembled from the collapser entry in `content.json`. Replace it with the real write-up.

Envoy load-balances and retries the N requests a thundering herd sends, but it has no notion that they are
the *same* request. collapser fills that gap: equivalent unary calls share one backend call while followers
wait on the same result.

## How a request is collapsed

![Many identical requests reach the sidecar; one reaches the backend](/blog/collapser/fan-in.svg)

Each request is keyed by SHA256 over the method, the payload, and any headers named in
`COLLAPSER_KEY_HEADERS`. The key is checked against a short TTL result cache, then an in-flight map.

```mermaid
flowchart LR
  R[request] --> K[key = sha256 method + payload + headers]
  K --> C{cached?}
  C -- yes --> H[serve cached result]
  C -- no --> F{in flight?}
  F -- yes --> W[follower: wait on leader's channel]
  F -- no --> L[leader: call backend on detached ctx]
  L --> P[publish, close channel]
  P --> W
```

### The leader/follower idea, simplified

A sketch of the pattern, not the repository's code:

```go
type call struct {
	done chan struct{}
	resp []byte
	err  error
}

func (c *Collapser) Do(key string, fn func(context.Context) ([]byte, error)) ([]byte, error) {
	c.mu.Lock()
	if cl, ok := c.inflight[key]; ok {
		c.mu.Unlock()
		<-cl.done // follower: no polling, no per-waiter bookkeeping
		return cl.resp, cl.err
	}
	cl := &call{done: make(chan struct{})}
	c.inflight[key] = cl
	c.mu.Unlock()

	// detached: one caller disconnecting must not cancel work others wait on
	ctx, cancel := context.WithTimeout(context.Background(), c.backendTimeout)
	defer cancel()
	cl.resp, cl.err = fn(ctx)
	close(cl.done)
	return cl.resp, cl.err
}
```

## Results

Measured on a local single-node kind cluster running Istio 1.28.1 with STRICT mTLS, synthetic identical
load. Backend calls were counted at the backend, not by the proxy.

| Concurrent identical requests | Backend calls | Reduction |
| ---: | ---: | ---: |
| 100 | 1 | 99.0% |
| 500 | 1 | 99.8% |
| 1,000 | 1 | 99.9% |
| 2,000 | 1 | 108 ms wall vs 50 ms of backend work |

## Known limitations

- Server-streaming RPCs look like unary ones without a proto descriptor, so only the first frame returns.
- The result cache is per-process: N replicas can make up to N backend calls for one key.
- With the default key, identical payloads from different users share a response unless their identity
  headers are named in `COLLAPSER_KEY_HEADERS`.

## Planned

- [ ] Optional proto descriptors for server-streaming
- [ ] Mutual TLS and custom CA bundles
- [ ] Per-method collapse policy
- [x] Kubernetes and Istio manifests plus a kind harness

Code: [github.com/VarunGitGood/collapser](https://github.com/VarunGitGood/collapser)
