FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH" \
    UV_LINK_MODE=copy

WORKDIR /app

RUN pip install --no-cache-dir uv

COPY pyproject.toml uv.lock .python-version ./
COPY src ./src
RUN uv sync --frozen --no-dev
COPY playground ./playground

RUN useradd --create-home --shell /usr/sbin/nologin app \
    && mkdir -p /home/app
USER app

EXPOSE 8000 8001

CMD ["uvicorn", "atlas_project.docs_api:app", "--host", "0.0.0.0", "--port", "8000"]
