"""Bounded query redaction and explicit database-target analysis.

This module reads statement text only. It imports no observer, probe, driver or
application code, and loads optional parsers only when a query is inspected.
Unsupported syntax remains unknown; raw queries never become a fallback.
"""

import re

_UNKNOWN_QUERY = "[query shape unavailable]"


def bo_query_shape(statement, language="sql", dialect=None):
    """Return a bounded, literal-free query and proven table references.

    Unsupported SQL is withheld, rather than falling back to raw SQL. Parser
    diagnostic context is disabled because errors can otherwise contain literals.
    Cypher uses Pygments only for redaction, not for semantic target inference.
    """
    if not isinstance(statement, str) or len(statement) > 32768:
        return _UNKNOWN_QUERY, [], ["query_not_parsed"]
    if language == "command":
        if re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,63}", statement):
            return statement, [], []
        return _UNKNOWN_QUERY, [], ["query_not_parsed"]
    try:
        if language == "cypher":
            from pygments.lexers import get_lexer_by_name
            from pygments.token import Comment, Error, Number, String

            tokens = list(get_lexer_by_name("cypher").get_tokens(statement))
            if any(kind in Error for kind, _ in tokens):
                return _UNKNOWN_QUERY, [], ["query_not_parsed"]
            clean = "".join(
                (" " if kind in Comment else "?" if kind in String or kind in Number else text)
                for kind, text in tokens
            )
            return " ".join(clean.split())[:256], [], ["cypher_targets_not_inferred"]
        if language != "sql":
            return _UNKNOWN_QUERY, [], ["query_not_parsed"]
        import sqlglot
        from sqlglot import exp

        # Native quoted/encoded values are separate SQLGlot expression classes,
        # not Literal subclasses. Redact the entire value before rendering it.
        literal_types = (
            exp.Literal,
            exp.RawString,
            exp.ByteString,
            exp.UnicodeString,
            exp.National,
            exp.HexString,
            exp.BitString,
            exp.Boolean,
            exp.Null,
        )
        dialect = {"postgresql": "postgres", "mssql": "tsql", "mariadb": "mysql"}.get(
            dialect, dialect
        )
        trees = sqlglot.parse(statement, read=dialect, error_message_context=0)
        if not trees or any(tree is None or tree.find(exp.Command) for tree in trees):
            return _UNKNOWN_QUERY, [], ["query_not_parsed"]
        targets = set()
        rendered = []
        for tree in trees:
            aliases = {cte.alias_or_name for cte in tree.find_all(exp.CTE)}
            for table in tree.find_all(exp.Table):
                if not isinstance(table.this, exp.Identifier):
                    continue
                if table.name in aliases and not table.db and not table.catalog:
                    continue
                targets.add(
                    "table:" + ".".join(p for p in (table.catalog, table.db, table.name) if p)
                )
            for item in tree.walk():
                item.comments = None
            tree = tree.transform(
                lambda item: (exp.Placeholder() if isinstance(item, literal_types) else item)
            )
            rendered.append(tree.sql(dialect=dialect, comments=False))
        return " ".join("; ".join(rendered).split())[:256], sorted(targets), []
    except Exception:
        return _UNKNOWN_QUERY, [], ["query_not_parsed"]


def _bo_sql_access(statement, dialect=None):
    """Identify table reads and DML destinations, without claiming column lineage.

    Reads use explicit table references. INSERT/UPDATE/DELETE destinations are
    writes; implicit reads within an UPDATE are not separate data-flow claims.
    Unresolved aliases and other statement families remain unknown.
    """
    try:
        import sqlglot
        from sqlglot import exp

        dialect = {"postgresql": "postgres", "mssql": "tsql", "mariadb": "mysql"}.get(
            dialect, dialect
        )
        trees = sqlglot.parse(statement, read=dialect, error_message_context=0)
        access = set()
        for tree in trees:
            if not isinstance(tree, (exp.Query, exp.Insert, exp.Update, exp.Delete)):
                return [], ["target_access_not_inferred"]
            aliases = {cte.alias_or_name for cte in tree.find_all(exp.CTE)}
            tables = list(tree.find_all(exp.Table))
            destinations = set()
            for command in tree.find_all(exp.Insert, exp.Update, exp.Delete):
                destination = command.this
                if isinstance(destination, exp.Schema):
                    destination = destination.this
                if not isinstance(destination, exp.Table):
                    return [], ["target_access_not_inferred"]
                if any(
                    table is not destination
                    and table.alias == destination.name
                    and table.name != destination.name
                    for table in tables
                ):
                    return [], ["target_access_not_inferred"]
                destinations.add(id(destination))
            for table in tables:
                if not isinstance(table.this, exp.Identifier):
                    return [], ["target_access_not_inferred"]
                if table.name in aliases and not table.db and not table.catalog:
                    continue
                key = "table:" + ".".join(p for p in (table.catalog, table.db, table.name) if p)
                access.add((key, "write" if id(table) in destinations else "read"))
        return [{"target": key, "action": action} for key, action in sorted(access)], []
    except Exception:
        return [], ["target_access_not_inferred"]
