from __future__ import annotations

import ast
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
import math
from typing import Any

import numpy as np
import pandas as pd

from app.engine import indicators as ind_lib

FORBIDDEN_CALLS = {
    "eval",
    "exec",
    "compile",
    "open",
    "__import__",
    "getattr",
    "setattr",
    "delattr",
    "globals",
    "locals",
    "vars",
    "dir",
    "input",
    "breakpoint",
}

ALLOWED_BUILTINS = {
    "abs": abs,
    "all": all,
    "any": any,
    "bool": bool,
    "dict": dict,
    "enumerate": enumerate,
    "float": float,
    "int": int,
    "len": len,
    "list": list,
    "max": max,
    "min": min,
    "range": range,
    "round": round,
    "set": set,
    "sorted": sorted,
    "sum": sum,
    "tuple": tuple,
    "zip": zip,
}


def validate_python_strategy(code: str) -> tuple[bool, list[str]]:
    """Static AST security and structure validation for Python Strategy SDK."""
    if not code or not code.strip():
        return False, ["Python strategy code cannot be empty"]

    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return False, [f"Syntax error at line {exc.lineno}: {exc.msg}"]

    errors: list[str] = []
    has_generate_signals = False

    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            errors.append(
                "Imports are disabled in sandbox; use pre-injected 'pd', 'np', 'math', and 'indicators'."
            )
        elif isinstance(node, ast.FunctionDef) and node.name == "generate_signals":
            has_generate_signals = True
        elif isinstance(node, ast.Attribute) and node.attr.startswith("__"):
            errors.append(f"Access to dunder attribute '{node.attr}' is forbidden.")
        elif isinstance(node, ast.Name) and node.id.startswith("__"):
            errors.append(f"Access to dunder identifier '{node.id}' is forbidden.")
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in FORBIDDEN_CALLS:
                errors.append(f"Call to forbidden builtin '{node.func.id}()' is not allowed.")

    if not has_generate_signals:
        errors.append("Strategy must define: def generate_signals(df, params): -> (entry_bool, exit_bool)")

    return len(errors) == 0, errors


def execute_python_strategy(
    code: str,
    df: pd.DataFrame,
    params: dict[str, Any] | None = None,
    timeout_seconds: float = 5.0,
) -> tuple[pd.Series, pd.Series]:
    """Execute validated Python strategy in a restricted namespace with timeout."""
    is_valid, errors = validate_python_strategy(code)
    if not is_valid:
        raise ValueError("; ".join(errors))

    safe_globals: dict[str, Any] = {
        "__builtins__": ALLOWED_BUILTINS,
        "np": np,
        "pd": pd,
        "math": math,
        "indicators": ind_lib,
    }
    local_ns: dict[str, Any] = {}

    def _run() -> tuple[pd.Series, pd.Series]:
        exec(compile(code, "<quintal-strategy>", "exec"), safe_globals, local_ns)
        fn = local_ns["generate_signals"]
        res = fn(df.copy(), dict(params or {}))
        if not isinstance(res, tuple) or len(res) != 2:
            raise ValueError("generate_signals(df, params) must return a tuple (entry_signals, exit_signals)")
        entry_sig, exit_sig = res
        entry_s = pd.Series(entry_sig, index=df.index).fillna(False).astype(bool)
        exit_s = pd.Series(exit_sig, index=df.index).fillna(False).astype(bool)
        return entry_s, exit_s

    with ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(_run)
        try:
            return future.result(timeout=timeout_seconds)
        except FuturesTimeoutError as exc:
            raise ValueError(f"Strategy execution exceeded {timeout_seconds}s timeout") from exc
