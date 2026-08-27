import asyncio
from collections import defaultdict

from fastapi import WebSocket


class WebSocketManager:
    def __init__(self) -> None:
        self._connections: dict[str, set[WebSocket]] = defaultdict(set)
        self._lock = asyncio.Lock()

    async def connect(self, api_key: str, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections[api_key].add(websocket)

    async def disconnect(self, api_key: str, websocket: WebSocket) -> None:
        async with self._lock:
            bucket = self._connections.get(api_key)
            if bucket is None:
                return
            bucket.discard(websocket)
            if not bucket:
                del self._connections[api_key]

    async def broadcast(self, api_key: str, payload: dict) -> None:
        async with self._lock:
            sockets = list(self._connections.get(api_key, set()))

        stale: list[WebSocket] = []
        for socket in sockets:
            try:
                await socket.send_json(payload)
            except Exception:
                stale.append(socket)

        if stale:
            async with self._lock:
                live = self._connections.get(api_key, set())
                for socket in stale:
                    live.discard(socket)
