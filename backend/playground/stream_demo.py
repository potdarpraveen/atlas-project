import asyncio
import json
import logging
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request
from fastapi.responses import StreamingResponse

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("stream-demo")

app = FastAPI(title="SSE Streaming Demo")

WORDS = (
    "Atlas sends a fake answer one word at a time so readers see progress while "
    "the rest of the response keeps arriving smoothly and predictably over the stream"
).split()

WORDS = (WORDS * 2)[:40]


async def fake_answer(fail: bool) -> AsyncIterator[str]:
    try:
        yield "event: status\ndata: " + json.dumps({"stage": "writing"}) + "\n\n"

        for index, word in enumerate(WORDS[:40], start=1):
            yield "event: token\ndata: " + json.dumps({"text": word}) + "\n\n"
            await asyncio.sleep(0.05)

            if fail and index == 20:
                yield "event: error\ndata: " + json.dumps({
                    "message": "Simulated stream failure at word 20"
                }) + "\n\n"
                return

        yield "event: done\ndata: " + json.dumps({"stage": "complete"}) + "\n\n"
    except asyncio.CancelledError:
        log.info("stream cancelled by disconnect")
        raise
    finally:
        log.info("stream generator closed")


@app.post("/stream")
async def stream(request: Request, fail: bool = False) -> StreamingResponse:
    log.info("stream started: fail=%s", fail)

    async def frames() -> AsyncIterator[str]:
        try:
            async for frame in fake_answer(fail):
                yield frame
        except asyncio.CancelledError:
            log.info("client disconnected; streaming cancelled")
            raise

    return StreamingResponse(
        frames(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("stream_demo:app", host="127.0.0.1", port=8001)
