"""Authentication dependencies for protected API routes."""

from typing import Annotated, cast

from fastapi import Depends, Request, status
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt.exceptions import InvalidTokenError
from sqlalchemy.ext.asyncio import AsyncEngine

from src.api.errors import error_response
from src.core.config import Settings
from src.core.security import decode_access_token
from src.schemas.auth import RegisterResponse
from src.services.auth import InvalidCredentialsError, get_current_user

bearer_auth = HTTPBearer(auto_error=False)


class AuthenticationError(Exception):
    """Authentication failed or could not run."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


async def handle_authentication_error(
    request: Request, exception: Exception
) -> JSONResponse:
    exc = cast(AuthenticationError, exception)
    response = error_response(request, exc.status_code, exc.code, exc.message)
    if exc.status_code == status.HTTP_401_UNAUTHORIZED:
        response.headers["WWW-Authenticate"] = "Bearer"
    return response


async def require_current_user(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_auth)],
) -> RegisterResponse:
    engine = cast(AsyncEngine | None, request.app.state.db_engine)
    secret_key = cast(Settings, request.app.state.settings).secret_key
    if engine is None or secret_key is None:
        raise AuthenticationError(
            503, "AUTH_UNAVAILABLE", "Authentication is unavailable"
        )

    try:
        if credentials is None:
            raise InvalidCredentialsError
        user_id = decode_access_token(
            credentials.credentials, secret_key.get_secret_value()
        )
        return await get_current_user(engine, user_id)
    except (InvalidTokenError, InvalidCredentialsError, ValueError) as exc:
        raise AuthenticationError(
            401, "INVALID_TOKEN", "Missing or invalid access token"
        ) from exc


CurrentUser = Annotated[RegisterResponse, Depends(require_current_user)]
