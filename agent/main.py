"""智能客服Agent HTTP 服务。"""

import os

import uvicorn

from config.settings import load_settings
from observability.logging_config import agent_access_log_enabled, configure_logging

load_settings()
configure_logging()

from api.routes import app

if __name__ == "__main__":
    uvicorn.run(
        app,
        host=os.getenv("AGENT_HOST", "127.0.0.1"),
        port=int(os.getenv("AGENT_PORT", "8000")),
        access_log=agent_access_log_enabled(),
        log_config=None,
    )
