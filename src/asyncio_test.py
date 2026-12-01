"""Try It 2: asyncio gather, semaphore caps, exceptions, and blocking calls."""

import asyncio
import time


async def run(n: int = 20, limit: int | None = None, raise_on: int | None = None,
              block_on: int | None = None) -> tuple[float, int, list[BaseException]]:
    sem = asyncio.Semaphore(limit or n)
    state = {"now": 0, "peak": 0}

    async def one(task_id: int) -> int:
        async with sem:
            state["now"] += 1
            state["peak"] = max(state["peak"], state["now"])
            try:
                if task_id == raise_on:
                    raise ValueError(f"task {task_id} failed")
                if task_id == block_on:
                    time.sleep(0.3)
                else:
                    await asyncio.sleep(0.3)
                return task_id
            finally:
                state["now"] -= 1

    started = time.perf_counter()
    outcomes = await asyncio.gather(
        *(one(task_id) for task_id in range(n)),
        return_exceptions=True,
    )
    elapsed = time.perf_counter() - started
    exceptions = [outcome for outcome in outcomes if isinstance(outcome, BaseException)]
    return elapsed, state["peak"], exceptions


async def main() -> None:
    uncapped_elapsed, uncapped_peak, uncapped_errors = await run()
    capped_elapsed, capped_peak, capped_errors = await run(limit=5)
    error_elapsed, error_peak, error_errors = await run(limit=5, raise_on=3)
    blocked_elapsed, blocked_peak, blocked_errors = await run(block_on=0)

    print(f"uncapped          {uncapped_elapsed:.2f} s, peak={uncapped_peak}, errors={len(uncapped_errors)}")
    print(f"cap 5             {capped_elapsed:.2f} s, peak={capped_peak}, errors={len(capped_errors)}")
    print(f"cap 5, task 3 err {error_elapsed:.2f} s, peak={error_peak}, errors={error_errors}")
    print(f"one time.sleep    {blocked_elapsed:.2f} s, peak={blocked_peak}, errors={len(blocked_errors)}")

    assert uncapped_peak == 20
    assert capped_peak == 5
    assert len(error_errors) == 1


if __name__ == "__main__":
    asyncio.run(main())
