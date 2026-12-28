"""集中管理模型、业务接口与运行配置。"""

from __future__ import annotations

import json
import os
from functools import cache
from pathlib import Path
from typing import Any

CAPABILITIES_PATH = Path(__file__).resolve().parents[1] / "agent_capabilities.json"
CASES_PATH = Path(__file__).resolve().parents[1] / "cases.yml"
ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
DEFAULT_ECOMMERCE_BASE_URL = "http://127.0.0.1:8081"
TRACE_SCHEMA_VERSION = "trace_event_v1"


def api_key_is_missing(api_key: str | None) -> bool:
    """判断环境里的模型 Key 是否仍是空值或占位值。"""
    if not api_key:
        return True
    normalized = api_key.strip()
    return normalized in {
        "",
        "你的模型平台 Key",
        "your-api-key",
        "your_api_key",
        "YOUR_API_KEY",
        "sk-your-api-key",
        "sk-xxx",
        "替换成你的真实Key",
    }


def load_agent_capabilities() -> dict[str, Any]:
    """读取工作台使用的能力清单。"""
    with CAPABILITIES_PATH.open(encoding="utf-8") as file:
        return json.load(file)


@cache
def load_settings() -> None:
    """读取仓库根目录的 .env，进程环境变量优先。"""
    from dotenv import load_dotenv

    load_dotenv(ENV_PATH, override=False, encoding="utf-8-sig")


def ecommerce_base_url() -> str:
    """返回平台业务后端地址，避免工具层直接读取环境变量。"""
    return os.getenv(
        "ECOMMERCE_BASE_URL", os.getenv("AGENT_ECOMMERCE_BASE_URL", DEFAULT_ECOMMERCE_BASE_URL)
    ).rstrip("/")


def openai_base_url() -> str:
    """返回 OpenAI 兼容模型服务地址，用于生成客服回复。"""
    return os.getenv("AGENT_OPENAI_BASE_URL", "https://api.siliconflow.cn/v1").rstrip("/")


def openai_model_name() -> str:
    """返回客服 Agent 默认使用的聊天模型名称。"""
    return os.getenv("AGENT_OPENAI_MODEL", "Qwen/Qwen3-8B")


def embedding_model_name() -> str:
    """返回知识检索使用的真实 Embedding 模型名称。"""
    return os.getenv("AGENT_EMBEDDING_MODEL", "BAAI/bge-m3")
