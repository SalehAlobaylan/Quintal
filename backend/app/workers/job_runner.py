from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
import logging
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import AsyncSessionLocal
from app.db.models import ResearchJob

logger = logging.getLogger("quintal.worker")

JobHandler = Callable[[AsyncSession, ResearchJob], Awaitable[UUID | None]]

_HANDLERS: dict[str, JobHandler] = {}
_WORKER_TASK: asyncio.Task | None = None
_STOP_EVENT: asyncio.Event | None = None


def register_handler(job_type: str, handler: JobHandler) -> None:
    _HANDLERS[job_type] = handler


async def enqueue_job(
    db: AsyncSession,
    job_type: str,
    payload: dict[str, Any],
) -> ResearchJob:
    job = ResearchJob(
        job_type=job_type,
        status="pending",
        progress_pct=0,
        payload=payload,
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job


async def process_next_job() -> bool:
    """Claim and execute one pending job using PostgreSQL SKIP LOCKED."""
    async with AsyncSessionLocal() as db:
        stmt = (
            select(ResearchJob)
            .where(ResearchJob.status == "pending")
            .order_by(ResearchJob.created_at.asc())
            .with_for_update(skip_locked=True)
            .limit(1)
        )
        res = await db.execute(stmt)
        job = res.scalar_one_or_none()
        if job is None:
            return False

        job.status = "running"
        job.started_at = datetime.now(timezone.utc)
        job.progress_pct = 10
        await db.commit()

        handler = _HANDLERS.get(job.job_type)
        if handler is None:
            job.status = "failed"
            job.error_message = f"No handler registered for job_type '{job.job_type}'"
            job.finished_at = datetime.now(timezone.utc)
            await db.commit()
            return True

        try:
            result_ref = await handler(db, job)
            job.status = "completed"
            job.progress_pct = 100
            job.result_ref = result_ref
            job.finished_at = datetime.now(timezone.utc)
            await db.commit()
        except Exception as exc:
            logger.exception("Research job %s failed", job.id)
            job.status = "failed"
            job.error_message = str(exc)
            job.finished_at = datetime.now(timezone.utc)
            await db.commit()
        return True


async def _worker_loop(poll_interval_seconds: float = 1.5) -> None:
    assert _STOP_EVENT is not None
    while not _STOP_EVENT.is_set():
        try:
            worked = await process_next_job()
            if worked:
                continue
        except Exception:
            # Database may not be up yet in dev; stay resilient
            pass
        try:
            await asyncio.wait_for(_STOP_EVENT.wait(), timeout=poll_interval_seconds)
        except asyncio.TimeoutError:
            continue


def start_worker() -> None:
    global _WORKER_TASK, _STOP_EVENT
    if _WORKER_TASK is not None and not _WORKER_TASK.done():
        return
    _STOP_EVENT = asyncio.Event()
    _WORKER_TASK = asyncio.create_task(_worker_loop(), name="quintal-pg-job-worker")


async def stop_worker() -> None:
    global _WORKER_TASK, _STOP_EVENT
    if _STOP_EVENT is not None:
        _STOP_EVENT.set()
    if _WORKER_TASK is not None:
        try:
            await asyncio.wait_for(_WORKER_TASK, timeout=3.0)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            _WORKER_TASK.cancel()
        _WORKER_TASK = None
