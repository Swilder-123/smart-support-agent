# 智能客服Agent

面向电商场景的客服系统。顾客在商城咨询商品、查物流、申请售后，客服人员在工作台核对工具调用和知识引用，运营人员在管理后台处理售后申请。

![Python](https://img.shields.io/badge/Python-3.13-3776AB)
![Java](https://img.shields.io/badge/Java-17-ED8B00)
![React](https://img.shields.io/badge/React-TypeScript-087EA4)

## 快速启动

安装带 Compose 的 Docker，在仓库根目录运行以下命令。首次构建需要下载镜像和依赖。

```sh
docker compose up -d --build
docker compose ps
```

不填模型密钥即可启动。首次初始化数据库需要一些时间，[业务就绪检查](http://127.0.0.1:18081/actuator/health/readiness) 返回 `UP` 后即可登录。

| 入口 | 用途 | 本地账号 |
| --- | --- | --- |
| [客服工作台](http://127.0.0.1:15173/) | 切换测试客户、查看检索依据、模拟审批、运行回归 | 默认选择张三 |
| [商城](http://127.0.0.1:18081/) | 选购商品、查询订单、联系客服 | `zhangsan` / `123456` |
| [管理后台](http://127.0.0.1:18081/admin/) | 管理商品、订单和售后申请 | `admin` / `admin123456` |
| [Agent API](http://127.0.0.1:18000/docs) | 调用对话、工作流、反馈和评测接口 | 仅供本机使用 |

商城和管理后台使用同一站点的登录会话。同时使用两个账号时，可在独立的浏览器配置或隐私窗口登录管理后台。

```sh
docker compose logs -f agent commerce
docker compose down
```

停止服务后 MySQL 数据卷会保留。Agent 的会话记忆、审批检查点、检索缓存、反馈和追踪记录保存在进程内，重启后清空。

## 业务流程

| 客户问题 | 处理方式 |
| --- | --- |
| 电子发票通常多久能准备好？ | 检索发票规则，返回开具时限与来源 |
| 降噪耳机现在的标价、活动价和库存分别是多少？ | 从商品接口获取价格和库存，区分商品优惠与平台通用规则 |
| 请查 SO20260602103000009-a1000009 的物流 | 核对当前用户订单，返回履约状态 |
| SO20260601090000008-a1000008 还没发货，我现在能退款吗？ | 校验支付和履约状态，向顾客展示申请确认选项 |
| SO20260712090000010-a1000010 已签收，我想七天无理由退货 | 核对签收时间、商品属性和退货原因，给出资格判断 |

以上订单属于 `U1001`。商城内的退款申请经顾客确认后写入 MySQL，状态为待审核。管理后台负责审核。工作台的审批按钮仅用于验证 Agent 暂停、恢复和重复请求处理，独立于商城售后单。所有支付和退款均为模拟操作。

## 系统组成

```mermaid
flowchart LR
    Customer[商城] --> Gateway[Spring Boot 业务服务]
    Admin[管理后台] --> Gateway
    Gateway --> DB[(MySQL)]
    Gateway --> Agent[FastAPI 客服服务]
    Console[客服工作台] --> Agent
    Console --> Gateway
    Agent -->|商品与订单查询| Gateway
    Agent --> Rules[Markdown 知识库]
    Agent --> Flow[LangGraph 售后工作流]
    Agent -.-> Model[可选模型服务]
```

- [agent](agent/) 使用 FastAPI、LangChain 和 LangGraph 实现意图路由、工具调用、知识检索、会话管理和售后工作流。检索使用内存向量索引与关键词召回。
- [console](console/) 提供 React 工作台，展示对话、执行摘要、工具结果、知识来源、成本估算和评测报告。
- [commerce](commerce/) 包含 Java 业务服务、登录鉴权、商品订单及售后管理。[商城与管理后台](commerce/frontend/) 构建后由 Spring Boot 托管。
- [checks](checks/) 包含针对独立测试库的跨服务检查。

## 模型配置

默认使用规则路由、字符向量和模板回复。要启用兼容 OpenAI 接口的模型，将 [.env.example](.env.example) 复制为根目录的 `.env`，填写配置后执行 `docker compose up -d`。

| 环境变量 | 作用 |
| --- | --- |
| `AGENT_OPENAI_API_KEY` | 服务端模型密钥，留空使用本地模式 |
| `AGENT_OPENAI_BASE_URL` | 模型服务地址，默认使用硅基流动 |
| `AGENT_OPENAI_MODEL` | 路由与回答模型 |
| `AGENT_EMBEDDING_MODEL` | 知识库向量模型 |
| `AGENT_OFFLINE_RAG` | 设为 `1` 后保留本地向量检索，可配合在线聊天模型 |
| `AGENT_BUSINESS_DATE` | Compose 默认按样例基准日 `2026-07-15` 计算退货窗口，显式留空使用系统日期 |
| `AGENT_SERVICE_AUTH_TOKEN` | Agent 查询业务接口的内部令牌 |
| `MYSQL_PASSWORD` | 本地业务库密码，首次初始化时生效 |

接入外部模型会向服务商发送请求内容和相关上下文，评测也可能产生调用费用。请使用测试数据，密钥仅保存在本地环境。

## 独立运行 Agent

只验证对话和工作流时，可使用 Python 3.13 和内置订单数据。以下命令在 Windows PowerShell 中运行。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agent/requirements.txt
$env:AGENT_DISABLE_LLM="1"
$env:AGENT_OFFLINE_RAG="1"
$env:AGENT_OFFLINE_FACTS="1"
$env:AGENT_BUSINESS_DATE="2026-07-15"
.\.venv\Scripts\python.exe agent/main.py
```

访问 [本地接口文档](http://127.0.0.1:8000/docs) 或向 `POST /chat` 发送以下 JSON。

```json
{
  "session_id": "support-001",
  "runtime_user_id": "U1001",
  "user_message": "请帮我查一下 SO20260602103000009-a1000009 的物流"
}
```

更多接口、源码构建和验证方法见 [开发文档](docs/development.md)。

## 部署边界

默认配置绑定到本机。工作台允许构造测试用户身份，Agent 接口信任调用方提供的用户和审核人字段，适用于隔离的开发环境。对外部署前需接入统一身份认证、服务端权限校验、持久化会话与审批审计，并关闭 `workbench` 配置及测试账号。请勿直接将当前工作台或 Agent 接口暴露到公网。
