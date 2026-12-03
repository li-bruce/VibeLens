"""Optional official driver listeners for the existing data runtime.

Driver callbacks translate real driver events into runtime entry/terminal calls.
The runtime retains capture policy, provenance, transaction ownership and event
emission. Passing its context explicitly avoids an import cycle or a second
source of operation identity. Listener installation never imports a Web service.
"""


def attach_sqlalchemy(runtime, engine, scope_context):
    """Install official SQLAlchemy driver events; return a listener removal function.

    Both Engine and AsyncEngine are supported. Only calls inside operation()
    are attributed. Observer connections and metadata/transport scopes are
    excluded. Cursor result streams are never read by these listeners.
    """
    from sqlalchemy import event

    engine = getattr(engine, "sync_engine", engine)
    pending = {}

    def before(connection, cursor, statement, parameters, execution_context, many):
        try:
            scope = scope_context.get()
            if (
                scope is None
                or scope.runtime is not runtime
                or not runtime._allowed(connection, scope.node)
            ):
                return
            pending[id(execution_context)] = runtime._begin(
                scope, statement, "sql", dialect=connection.dialect.name
            )
        except Exception:
            runtime.bo_errors += 1

    def after(connection, cursor, statement, parameters, execution_context, many):
        try:
            call = pending.pop(id(execution_context), None)
            runtime._finish(call, "executed", {"rows": cursor.rowcount})
        except Exception:
            runtime.bo_errors += 1

    def failed(exception_context):
        try:
            call = pending.pop(id(exception_context.execution_context), None)
            runtime._finish(call, "failed", error=exception_context.original_exception)
        except Exception:
            runtime.bo_errors += 1

    listeners = [
        ("before_cursor_execute", before),
        ("after_cursor_execute", after),
        ("handle_error", failed),
    ]
    for name, callback in listeners:
        event.listen(engine, name, callback)

    def detach():
        for name, callback in listeners:
            if event.contains(engine, name, callback):
                event.remove(engine, name, callback)
        pending.clear()

    runtime.bo_listeners.append(detach)
    return detach


def pymongo_listener(runtime, connection, scope_context):
    """Create an official CommandListener for actual MongoDB network commands.

    Pass it to MongoClient(event_listeners=[listener]). Assign
    ``listener.bo_connection = client`` afterwards for exact exclusion. Lazy
    cursors only produce events when the application sends find/getMore.
    """
    from pymongo.monitoring import CommandListener

    class BOCommands(CommandListener):
        def __init__(self):
            self.bo_connection = connection
            self.bo_pending = {}

        def started(self, event):
            try:
                scope = scope_context.get()
                if (
                    scope is None
                    or scope.runtime is not runtime
                    or not runtime._allowed(self.bo_connection, scope.node)
                ):
                    return
                collection = event.command.get(event.command_name)
                if event.command_name == "getMore":
                    collection = event.command.get("collection")
                targets = ["collection:" + collection] if isinstance(collection, str) else []
                self.bo_pending[(event.connection_id, event.request_id)] = runtime._begin(
                    scope,
                    event.command_name,
                    "command",
                    targets,
                    target_source="driver" if targets else "unresolved",
                )
            except Exception:
                runtime.bo_errors += 1

        def succeeded(self, event):
            try:
                call = self.bo_pending.pop((event.connection_id, event.request_id), None)
                # MongoDB may acknowledge a command with ok=1 but include
                # writeErrors. The driver raises those after commandSucceeded.
                write_errors = event.reply.get("writeErrors")
                concern_error = event.reply.get("writeConcernError")
                if call and (write_errors or concern_error):
                    rows = event.reply.get("n")
                    known = type(rows) is int and rows >= 0
                    runtime._emit(
                        call,
                        "error",
                        {
                            "status": (
                                "acknowledgement_failed"
                                if concern_error
                                else ("partial_failure" if known and rows > 0 else "failed")
                            ),
                            "error_type": (
                                "DatabaseWriteConcernError"
                                if concern_error
                                else "DatabaseWriteError"
                            ),
                            "rows_known": known,
                            **({"rows": rows} if known else {}),
                        },
                    )
                else:
                    runtime._finish(call, "executed", {"rows": event.reply.get("n")})
            except Exception:
                runtime.bo_errors += 1

        def failed(self, event):
            try:
                call = self.bo_pending.pop((event.connection_id, event.request_id), None)
                if call:
                    runtime._emit(
                        call,
                        "error",
                        {"status": "failed", "error_type": "DatabaseCommandError"},
                    )
            except Exception:
                runtime.bo_errors += 1

    return BOCommands()
