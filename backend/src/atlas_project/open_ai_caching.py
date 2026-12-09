# --- OpenAI Prompt Caching Demonstration ---
async def demo_openai_prompt_caching():
    # OpenAI's prompt caching requires a prefix of at least 1,024 tokens to kick in.
    # We construct a large context using our existing tickets.
    large_context = " ".join(TICKETS) * 15
    messages = [
        {"role": "system", "content": "You are a precise analyzer. Use this background context to answer questions: " + large_context},
        {"role": "user", "content": "What is the main topic of these tickets? Be extremely brief."}
    ]

    print("--- Demonstrating OpenAI Prompt Caching ---")

    # First call: Cold run (no cache hits)
    print("Sending first call (cold run)... [waiting for API response]")
    r1 = llm.chat.completions.create(model=MODEL, messages=messages, temperature=0, max_tokens=20)
    u1 = r1.usage
    cached_in_r1 = getattr(u1.prompt_tokens_details, "cached_tokens", 0) or 0
    print(f"Run 1 - Total Input Tokens: {u1.prompt_tokens}, Cached Input Tokens: {cached_in_r1}")

    # Second call: Warm run (exact same prompt prefix should hit the cache)
    print("\nSending second call (warm run)... [waiting for API response]")
    r2 = llm.chat.completions.create(model=MODEL, messages=messages, temperature=0, max_tokens=20)
    u2 = r2.usage
    cached_in_r2 = getattr(u2.prompt_tokens_details, "cached_tokens", 0) or 0
    print(f"Run 2 - Total Input Tokens: {u2.prompt_tokens}, Cached Input Tokens: {cached_in_r2}")
    print(f"Saved {cached_in_r2} input tokens via OpenAI's automatic prompt caching!")

# Execute the demo directly using Colab's top-level await support
await demo_openai_prompt_caching()
