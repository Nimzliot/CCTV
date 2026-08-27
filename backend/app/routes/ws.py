from fastapi import APIRouter, Request, WebSocket, WebSocketDisconnect

from ..storage import get_tenant_by_api_key

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/alerts/{api_key}")
async def alerts_socket(websocket: WebSocket, api_key: str) -> None:
    tenant = get_tenant_by_api_key(api_key)
    if tenant is None:
        await websocket.close(code=1008)
        return

    ws_manager = websocket.app.state.ws_manager
    await ws_manager.connect(api_key, websocket)

    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        await ws_manager.disconnect(api_key, websocket)
    except Exception:
        await ws_manager.disconnect(api_key, websocket)
