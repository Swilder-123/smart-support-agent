"""在独立的本地测试库中验证商城、工作台和管理后台的协作。"""

import argparse
from time import monotonic, sleep

import httpx


def wait_for(client, path):
    deadline = monotonic() + 150
    while monotonic() < deadline:
        try:
            if client.get(path).is_success:
                return
        except httpx.TransportError:
            pass
        sleep(2)
    raise TimeoutError(f"服务未就绪 {path}")


def data(response):
    response.raise_for_status()
    payload = response.json()
    assert payload["success"], payload.get("message")
    return payload["data"]


def run(agent, shop):
    wait_for(agent, "/health")
    # Spring Boot 在 CommandLineRunner 写完初始订单与售后记录后才会接受流量。
    wait_for(shop, "/actuator/health/readiness")
    for path in ("/", "/admin/"):
        page = shop.get(path)
        assert page.is_success and "智能客服Agent" in page.text
    context = data(shop.get("/api/workbench/users/U1001/order-context"))
    assert context["orders"]
    for _ in range(2):
        report = agent.post("/eval/run", json={}).raise_for_status().json()
        assert report["total"] >= 16 and not report["failed"], [
            (case["case_id"], case["failure_categories"], case["actual_answer"])
            for case in report["results"] if not case["passed"]
        ]

    def login(name, password):
        data(shop.post("/api/auth/login", json={"username": name, "password": password}))

    def ask(message):
        result = data(
            shop.post(
                "/api/customer-service/chat", json={"message": message, "pageContext": {"type": "HOME"}}
            )
        )
        assert not result["fallback"], result["answer"]
        return result

    login("zhangsan", "123456")
    assert "运输中" in ask("请查 SO20260602103000009-a1000009 的物流")["answer"]
    assert "24" in ask("电子发票通常多久能准备好？")["answer"]
    order = "SO20260601090000008-a1000008"
    refund = ask(f"{order} 还没发货，我现在能退款吗？")
    assert refund["confirmRequired"] and refund["relatedOrderNo"] == order
    body = {
        "sessionId": refund["sessionId"],
        "resumeToken": refund["resumeToken"],
        "decision": "CONFIRM_SUBMIT",
        "relatedOrderNo": order,
    }
    path = "/api/customer-service/resume"
    request = data(shop.post(path, json=body))
    assert "等待人工审核" in request["answer"]
    assert shop.post(path, json=body).status_code == 409
    assert "待审核" in ask(f"查 {order} 的退款进度")["answer"]
    login("admin", "admin123456")
    pending = data(shop.get("/api/admin/after-sales", params={"orderNo": order}))
    assert len(pending) == 1 and pending[0]["status"] == "PENDING_REVIEW"
    print("通过两轮回归及商城登录、物流、发票、退款提交、重复提交拦截、后台待审检查。")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="仅对新建的本地测试库运行，将写入一条售后申请。")
    parser.add_argument("--agent-port", type=int, default=18000)
    parser.add_argument("--shop-port", type=int, default=18081)
    args = parser.parse_args()
    with (
        httpx.Client(base_url=f"http://127.0.0.1:{args.agent_port}", timeout=60, trust_env=False) as agent,
        httpx.Client(base_url=f"http://127.0.0.1:{args.shop_port}", timeout=60, trust_env=False) as shop,
    ):
        run(agent, shop)
