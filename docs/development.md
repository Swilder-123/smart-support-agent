# 开发与验证

## 请求路径

商城通过 Spring Security 登录。客服网关从会话中获取用户身份并构造订单摘要，将请求转给 Agent。Agent 从当前问题提取订单号，缺少信息时再参考页面上下文与短期记忆。商品、物流和退款进度通过业务工具查询，活动和售后条款来自 [知识库](../agent/knowledge/)。

模型不可用时启用规则路由。遇到证据不足、业务服务异常或高风险操作，服务会要求补充信息、提示人工处理或暂停流程。工作台可查看公开执行记录。成本面板提供估算值，实际费用以服务商账单为准。

| 方法 | Agent 路径 | 功能 |
| --- | --- | --- |
| GET | `/health` | 服务健康状态 |
| GET | `/capabilities` | 版本、接口与能力清单 |
| POST | `/chat` | 返回回复、引用、工具记录与会话状态 |
| GET | `/sessions/{session_id}/trace` | 查询会话执行事件 |
| POST | `/chat/resume` | 校验工作台审批凭证并重新查询订单状态 |
| POST | `/eval/run` | 传入 `{}` 运行全部用例，也可指定 `case_id` |
| POST | `/feedback/submit` | 关联当前问答和反馈，生成临时评测用例 |

工作台通过 `/agent-api/` 代理到 Agent，通过 `/api/` 访问 Java 业务服务。商城用户通过 `/api/customer-service/chat` 发起咨询，使用 `/api/customer-service/resume` 确认或取消申请。管理后台从 `/api/admin/after-sales` 查看提交结果。

## 源码构建

项目使用 Python 3.13、Node.js 22.12 及以上的 22.x 版本、JDK 17 或 21、Maven 3.9 和 MySQL 8。每组命令从仓库根目录开始。

### 客服工作台

```sh
cd console
npm ci
npm run build
npm run dev
```

Vite 默认监听 5173，代理至本机 8000 和 8081。完整的客户管理与订单上下文依赖 Java 服务。

### 商城及业务服务

```sh
cd commerce/frontend
npm ci
npm run build
cd ..
mvn package
```

本机运行 JAR 时，通过环境变量提供 `SPRING_DATASOURCE_URL`、`SPRING_DATASOURCE_USERNAME`、`SPRING_DATASOURCE_PASSWORD`，并设置 `AGENT_SERVICE_BASE_URL=http://127.0.0.1:8000`。使用单独的空数据库，设置 `SPRING_PROFILES_ACTIVE=workbench` 以载入测试数据。Java 和 Python 两端的 `AGENT_SERVICE_AUTH_TOKEN` 需一致。连接 Java 服务时清除 Python 的 `AGENT_OFFLINE_FACTS`。

```sh
java -jar target/ecommerce-backend-0.0.1-SNAPSHOT.jar
```

## 回归测试

在已安装 [Python 依赖](../agent/requirements.txt) 的环境中运行以下命令。测试强制关闭外部模型调用，使用内置数据并在同一进程内重复执行固定用例，覆盖缓存命中路径。

```sh
cd agent
python -m unittest discover -s tests -v
```

[固定用例](../agent/cases.yml) 校验回复中的业务事实、工具选择、引用、执行事件及工作流状态。修改 [提示词](../agent/prompts/) 或知识文件后重启 Agent 以刷新缓存。

### 跨服务检查

[检查脚本](../checks/stack.py) 会提交一条模拟退款申请。仅在新建的独立测试库中执行一次。下列命令使用独立的 Compose 项目名，先确保默认端口未被占用，且未配置在线密钥。

```sh
docker compose -p support-check up -d --build
python checks/stack.py
docker compose -p support-check down
```

脚本验证商城与后台页面、两轮回归、账号登录、物流、发票、用户确认、重复提交拦截和管理员待审记录。重新测试时使用新的项目名，以免复用已有售后单。GitHub Actions 在独立运行环境中执行相同检查。
