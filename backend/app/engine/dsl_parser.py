from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

import pandas as pd

from app.engine.indicators import compute_indicator

VARIABLES = {"OPEN", "HIGH", "LOW", "CLOSE", "VOLUME"}

INDICATOR_SPECS: dict[str, tuple[int, int]] = {
    "SMA": (1, 1),
    "EMA": (1, 1),
    "RSI": (0, 1),
    "MACD": (0, 3),
    "MACD_LINE": (0, 3),
    "MACD_SIGNAL": (0, 3),
    "MACD_HIST": (0, 3),
    "BB_UPPER": (0, 2),
    "BB_MIDDLE": (0, 2),
    "BB_LOWER": (0, 2),
    "ATR": (0, 1),
    "STOCH_K": (0, 2),
    "STOCH_D": (0, 2),
    "ADX": (0, 1),
}

TOKEN_REGEX = re.compile(
    r"""
    (?P<SPACE>\s+)
    |(?P<NUMBER>\d+(?:\.\d+)?)
    |(?P<COMP>>=|<=|==|!=|>|<)
    |(?P<OP>[+\-*/])
    |(?P<LPAREN>\()
    |(?P<RPAREN>\))
    |(?P<COMMA>,)
    |(?P<IDENT>[A-Za-z_][A-Za-z0-9_]*)
    """,
    re.VERBOSE,
)


@dataclass(frozen=True)
class Token:
    kind: str
    value: str
    pos: int


@dataclass
class ValidationReport:
    is_valid: bool
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    indicators: list[str] = field(default_factory=list)
    variables: list[str] = field(default_factory=list)
    warmup_bars: int = 0


def tokenize(expr: str) -> list[Token]:
    tokens: list[Token] = []
    pos = 0
    while pos < len(expr):
        match = TOKEN_REGEX.match(expr, pos)
        if not match:
            raise ValueError(f"Unexpected character '{expr[pos]}' at position {pos}")
        kind = match.lastgroup
        value = match.group()
        if kind != "SPACE":
            if kind == "IDENT":
                upper = value.upper()
                if upper in ("AND", "OR", "NOT"):
                    tokens.append(Token(upper, upper, pos))
                else:
                    tokens.append(Token("IDENT", upper, pos))
            else:
                tokens.append(Token(kind or "", value, pos))
        pos = match.end()
    return tokens


# AST Nodes
@dataclass
class NumberNode:
    value: float


@dataclass
class VarNode:
    name: str


@dataclass
class IndicatorNode:
    name: str
    params: tuple[float, ...]

    @property
    def key(self) -> str:
        if not self.params:
            return self.name
        formatted = ", ".join(str(int(p) if p.is_integer() else p) for p in self.params)
        return f"{self.name}({formatted})"


@dataclass
class UnaryNode:
    op: str
    operand: Any


@dataclass
class BinaryNode:
    op: str
    left: Any
    right: Any


class DSLParser:
    """Safe recursive-descent parser shared by strategy validator and backtest engine."""

    def __init__(self, tokens: list[Token]) -> None:
        self.tokens = tokens
        self.pos = 0
        self.indicators: dict[str, IndicatorNode] = {}
        self.variables: set[str] = set()

    def peek(self) -> Token | None:
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def consume(self, expected_kind: str | None = None) -> Token:
        tok = self.peek()
        if tok is None:
            raise ValueError("Unexpected end of expression")
        if expected_kind and tok.kind != expected_kind:
            raise ValueError(f"Expected {expected_kind} but got '{tok.value}' at pos {tok.pos}")
        self.pos += 1
        return tok

    def parse(self) -> Any:
        if not self.tokens:
            raise ValueError("Expression cannot be empty")
        node = self.parse_or()
        if self.pos != len(self.tokens):
            tok = self.peek()
            raise ValueError(f"Unexpected token '{tok.value}' at position {tok.pos}")
        return node

    def parse_or(self) -> Any:
        node = self.parse_and()
        while self.peek() and self.peek().kind == "OR":
            self.consume("OR")
            node = BinaryNode("OR", node, self.parse_and())
        return node

    def parse_and(self) -> Any:
        node = self.parse_not()
        while self.peek() and self.peek().kind == "AND":
            self.consume("AND")
            node = BinaryNode("AND", node, self.parse_not())
        return node

    def parse_not(self) -> Any:
        if self.peek() and self.peek().kind == "NOT":
            self.consume("NOT")
            return UnaryNode("NOT", self.parse_not())
        return self.parse_comparison()

    def parse_comparison(self) -> Any:
        node = self.parse_add_sub()
        while self.peek() and self.peek().kind == "COMP":
            op = self.consume("COMP").value
            node = BinaryNode(op, node, self.parse_add_sub())
        return node

    def parse_add_sub(self) -> Any:
        node = self.parse_mul_div()
        while self.peek() and self.peek().kind == "OP" and self.peek().value in ("+", "-"):
            op = self.consume("OP").value
            node = BinaryNode(op, node, self.parse_mul_div())
        return node

    def parse_mul_div(self) -> Any:
        node = self.parse_unary()
        while self.peek() and self.peek().kind == "OP" and self.peek().value in ("*", "/"):
            op = self.consume("OP").value
            node = BinaryNode(op, node, self.parse_unary())
        return node

    def parse_unary(self) -> Any:
        if self.peek() and self.peek().kind == "OP" and self.peek().value == "-":
            self.consume("OP")
            return UnaryNode("-", self.parse_unary())
        return self.parse_primary()

    def parse_primary(self) -> Any:
        tok = self.peek()
        if tok is None:
            raise ValueError("Unexpected end of expression")

        if tok.kind == "NUMBER":
            self.consume("NUMBER")
            return NumberNode(float(tok.value))

        if tok.kind == "LPAREN":
            self.consume("LPAREN")
            node = self.parse_or()
            self.consume("RPAREN")
            return node

        if tok.kind == "IDENT":
            ident = self.consume("IDENT").value
            if self.peek() and self.peek().kind == "LPAREN":
                return self._parse_indicator_call(ident)
            if ident in VARIABLES:
                self.variables.add(ident)
                return VarNode(ident)
            if ident in INDICATOR_SPECS:
                min_p, _ = INDICATOR_SPECS[ident]
                if min_p > 0:
                    raise ValueError(f"{ident} requires at least {min_p} parameter(s)")
                ind = IndicatorNode(ident, ())
                self.indicators[ind.key] = ind
                return ind
            raise ValueError(f"Unknown identifier '{ident}'")

        raise ValueError(f"Unexpected token '{tok.value}' at position {tok.pos}")

    def _parse_indicator_call(self, name: str) -> IndicatorNode:
        if name not in INDICATOR_SPECS:
            raise ValueError(f"Unknown indicator '{name}'")
        self.consume("LPAREN")
        params: list[float] = []
        if self.peek() and self.peek().kind != "RPAREN":
            while True:
                num_tok = self.consume("NUMBER")
                val = float(num_tok.value)
                if val <= 0:
                    raise ValueError(f"Indicator parameter in {name}() must be positive")
                params.append(val)
                if self.peek() and self.peek().kind == "COMMA":
                    self.consume("COMMA")
                    continue
                break
        self.consume("RPAREN")
        min_p, max_p = INDICATOR_SPECS[name]
        if not (min_p <= len(params) <= max_p):
            raise ValueError(
                f"{name}() expects between {min_p} and {max_p} parameters, got {len(params)}"
            )
        ind = IndicatorNode(name, tuple(params))
        self.indicators[ind.key] = ind
        return ind


def _estimate_warmup(indicators: dict[str, IndicatorNode]) -> int:
    warmup = 0
    for ind in indicators.values():
        if ind.name in ("SMA", "EMA", "RSI", "ATR"):
            warmup = max(warmup, int(ind.params[0]) if ind.params else 14)
        elif ind.name == "ADX":
            warmup = max(warmup, (int(ind.params[0]) if ind.params else 14) * 2)
        elif ind.name in ("MACD", "MACD_LINE", "MACD_SIGNAL", "MACD_HIST"):
            slow = int(ind.params[1]) if len(ind.params) >= 2 else 26
            sig = int(ind.params[2]) if len(ind.params) >= 3 else 9
            warmup = max(warmup, slow + sig)
        elif ind.name in ("BB_UPPER", "BB_MIDDLE", "BB_LOWER"):
            warmup = max(warmup, int(ind.params[0]) if ind.params else 20)
        elif ind.name in ("STOCH_K", "STOCH_D"):
            k = int(ind.params[0]) if ind.params else 14
            d = int(ind.params[1]) if len(ind.params) >= 2 else 3
            warmup = max(warmup, k + d)
    return warmup


def validate_dsl(expr: str) -> tuple[ValidationReport, Any | None, dict[str, IndicatorNode]]:
    if not expr or not expr.strip():
        return ValidationReport(is_valid=False, errors=["Equation cannot be empty"]), None, {}
    try:
        tokens = tokenize(expr)
        parser = DSLParser(tokens)
        ast = parser.parse()
        warnings: list[str] = []
        if not parser.indicators and not parser.variables:
            warnings.append("Equation does not reference any price variables or indicators.")
        return (
            ValidationReport(
                is_valid=True,
                warnings=warnings,
                indicators=sorted(parser.indicators.keys()),
                variables=sorted(parser.variables),
                warmup_bars=_estimate_warmup(parser.indicators),
            ),
            ast,
            parser.indicators,
        )
    except ValueError as exc:
        return ValidationReport(is_valid=False, errors=[str(exc)]), None, {}


def precompute_indicators(
    df: pd.DataFrame, indicators: dict[str, IndicatorNode]
) -> dict[str, pd.Series]:
    return {key: compute_indicator(df, node.name, node.params) for key, node in indicators.items()}


def evaluate_ast(
    node: Any, df: pd.DataFrame, computed: dict[str, pd.Series]
) -> pd.Series:
    if isinstance(node, NumberNode):
        return pd.Series(node.value, index=df.index, dtype="float64")
    if isinstance(node, VarNode):
        return df[node.name.lower()].astype("float64")
    if isinstance(node, IndicatorNode):
        return computed[node.key].astype("float64")
    if isinstance(node, UnaryNode):
        val = evaluate_ast(node.operand, df, computed)
        if node.op == "-":
            return -val
        if node.op == "NOT":
            return ~val.fillna(False).astype(bool)
    if isinstance(node, BinaryNode):
        left = evaluate_ast(node.left, df, computed)
        right = evaluate_ast(node.right, df, computed)
        if node.op == "+":
            return left + right
        if node.op == "-":
            return left - right
        if node.op == "*":
            return left * right
        if node.op == "/":
            return left / right.replace(0.0, float("nan"))
        if node.op == ">":
            return (left > right).where(left.notna() & right.notna(), False)
        if node.op == "<":
            return (left < right).where(left.notna() & right.notna(), False)
        if node.op == ">=":
            return (left >= right).where(left.notna() & right.notna(), False)
        if node.op == "<=":
            return (left <= right).where(left.notna() & right.notna(), False)
        if node.op == "==":
            return (left == right).where(left.notna() & right.notna(), False)
        if node.op == "!=":
            return (left != right).where(left.notna() & right.notna(), False)
        if node.op == "AND":
            return left.fillna(False).astype(bool) & right.fillna(False).astype(bool)
        if node.op == "OR":
            return left.fillna(False).astype(bool) | right.fillna(False).astype(bool)
    raise ValueError(f"Unsupported AST node: {node}")
