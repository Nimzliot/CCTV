from fastapi import APIRouter

from .. import storage
from ..schemas import BootstrapRequest, BootstrapResponse

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/bootstrap", response_model=BootstrapResponse)
def bootstrap(payload: BootstrapRequest) -> BootstrapResponse:
    tenant = storage.create_tenant(payload.tenant_name)
    return BootstrapResponse(
        tenant_id=tenant["id"],
        tenant_name=tenant["name"],
        api_key=tenant["api_key"],
    )
