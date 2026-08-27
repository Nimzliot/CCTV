from fastapi import Depends, Header, HTTPException, status

from . import storage


def get_current_tenant(x_api_key: str = Header(default="", alias="x-api-key")) -> dict:
    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing x-api-key header",
        )

    tenant = storage.get_tenant_by_api_key(x_api_key)
    if tenant is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )

    return tenant


def get_tenant_dependency(tenant: dict = Depends(get_current_tenant)) -> dict:
    return tenant
