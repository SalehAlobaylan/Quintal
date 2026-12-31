from __future__ import annotations

import hmac


def is_authorized_request(
    expected_api_key: str | None,
    authorization_header: str | None,
    x_api_key_header: str | None,
) -> bool:
    """
    Optional API key check for multi-user or hosted deployments.
    When expected_api_key is None/empty, local-first open mode is active.
    """
    if not expected_api_key:
        return True

    candidate: str | None = None
    if x_api_key_header:
        candidate = x_api_key_header.strip()
    elif authorization_header:
        parts = authorization_header.strip().split(" ", 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            candidate = parts[1].strip()
        else:
            candidate = authorization_header.strip()

    if not candidate:
        return False
    return hmac.compare_digest(candidate, expected_api_key.strip())
