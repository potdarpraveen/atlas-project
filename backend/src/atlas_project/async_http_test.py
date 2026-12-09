"""Try It 3: concurrency caps, 429 responses, retries, and backoff."""

import asyncio
import time

import httpx

RETRYABLE = {429, 500, 502, 503, 504}


def make_strict_server(max_in_flight: int = 10, delay: float = 0.1):
    state = {"now": 0, "peak": 0, "429s": 0}

    async def handler(request: httpx.Request) -> httpx.Response:
        if state["now"] >= max_in_flight:
            state["429s"] += 1
            return httpx.Response(429)

        state["now"] += 1
        state["peak"] = max(state["peak"], state["now"])
        try:
            await asyncio.sleep(delay)
            item_id = int(request.url.path.rsplit("/", 1)[-1])
            return httpx.Response(200, json={"id": item_id})
        finally:
            state["now"] -= 1

    return handler, state


def make_client(handler, limit: int) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        transport=httpx.MockTransport(handler),
        base_url="https://mock.atlas",
        limits=httpx.Limits(max_connections=limit),
        timeout=10.0,
    )


async def fetch_many(
    client: httpx.AsyncClient,
    ids: list[int],
    limit: int,
) -> list[dict]:
    sem = asyncio.Semaphore(limit)

    async def one(item_id: int) -> dict:
        async with sem:
            response = await client.get(f"/items/{item_id}")
            response.raise_for_status()
            return response.json()

    return await asyncio.gather(*(one(item_id) for item_id in ids))


async def aget_with_retry(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    item_id: int,
    tries: int = 30,
) -> httpx.Response:
    for attempt in range(tries):
        try:
            async with sem:
                response = await client.get(f"/items/{item_id}")
        except httpx.TransportError:
            response = None

        if response is not None and response.status_code not in RETRYABLE:
            response.raise_for_status()
            return response

        if attempt < tries - 1:
            wait = 0.05
            await asyncio.sleep(wait)

    raise RuntimeError(f"/items/{item_id}: gave up after {tries} attempts")


async def fetch_many_retry(
    client: httpx.AsyncClient,
    ids: list[int],
    limit: int,
) -> list[dict]:
    sem = asyncio.Semaphore(limit)

    async def one(item_id: int) -> dict:
        response = await aget_with_retry(client, sem, item_id)
        return response.json()

    return await asyncio.gather(*(one(item_id) for item_id in ids))


async def main() -> None:
    ids = list(range(100))

    for cap in (10, 20):
        handler, state = make_strict_server(max_in_flight=10, delay=0.1)
        async with make_client(handler, limit=cap) as client:
            try:
                started = time.perf_counter()
                rows = await fetch_many(client, ids, limit=cap)
                elapsed = time.perf_counter() - started
                print(
                    f"cap {cap}: {len(rows)} items, "
                    f"peak={state['peak']}, 429s={state['429s']}, {elapsed:.2f}s"
                )
            except httpx.HTTPStatusError as error:
                print(f"cap {cap}: failed with {error.response.status_code}")

    handler, state = make_strict_server(max_in_flight=10, delay=0.1)
    async with make_client(handler, limit=20) as client:
        started = time.perf_counter()
        rows = await fetch_many_retry(client, ids, limit=20)
        elapsed = time.perf_counter() - started

    print(
        f"cap 20 + retry: {len(rows)} items, "
        f"peak={state['peak']}, 429s={state['429s']}, {elapsed:.2f}s"
    )
    print(
        "Retry wait: OUTSIDE the semaphore. "
        "The HTTP attempt holds a slot; backoff does not."
    )


if __name__ == "__main__":
    asyncio.run(main())
