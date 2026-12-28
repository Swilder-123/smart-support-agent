"""无需模型密钥、MySQL 或网络的接口测试。"""

import os
import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient

from main import app
from state.session_state import BACKFILLED_CASES, FEEDBACK_RECORDS

ORDER = "SO20260601090000008-a1000008"


@patch.dict(
    os.environ,
    {
        "AGENT_DISABLE_LLM": "1",
        "AGENT_OFFLINE_RAG": "1",
        "AGENT_OFFLINE_FACTS": "1",
        "AGENT_BUSINESS_DATE": "2026-07-15",
    },
)
class AgentTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.session = uuid4().hex
        self.addCleanup(BACKFILLED_CASES.clear)
        self.addCleanup(FEEDBACK_RECORDS.clear)

    def post(self, path, **payload):
        response = self.client.post(path, json=payload)
        self.assertEqual(response.status_code, 200, response.text[:400])
        return response.json()

    def ask(self, message, user="U1001"):
        return self.post("/chat", session_id=self.session, runtime_user_id=user, user_message=message)

    def approval(self):
        flow = self.ask(f"{ORDER} 还没发货，我想退款")["session_state"]["workflow"]
        self.assertEqual(flow["status"], "paused")
        return {
            "session_id": self.session,
            "workflow_id": flow["workflow_id"],
            "resume_token": flow["resume_token"],
            "reviewer_role": "after_sale_manager",
            "reviewer_id": "ops-1",
            "decision": "approved",
        }

    def test_service_identity(self):
        self.assertEqual(self.client.get("/health").json()["status"], "ok")
        self.assertEqual(self.client.get("/capabilities").json()["agent"]["name"], "智能客服Agent")
        self.assertIn("智能客服Agent", self.ask("你是谁？")["answer"])

    def test_fixed_cases_with_warm_cache(self):
        for _ in range(2):
            report = self.post("/eval/run")
            self.assertGreaterEqual(report["total"], 16)
            self.assertFalse([r for r in report["results"] if not r["passed"]])

    def test_wrong_owner_cannot_request_refund(self):
        response = self.ask(f"{ORDER} 还没发货，我想退款", user="U1002")
        self.assertIsNone(response["session_state"]["workflow"])

    def test_approval_is_idempotent_and_trace_is_redacted(self):
        payload = self.approval()
        first = self.post("/chat/resume", **payload)
        repeat = self.post("/chat/resume", **payload)
        self.assertEqual(first["status"], "completed")
        self.assertTrue(repeat["resume_result"]["idempotent_replay"])
        self.assertEqual(first["resume_result"]["request_id"], repeat["resume_result"]["request_id"])
        payload["decision"] = "rejected"
        self.assertEqual(self.post("/chat/resume", **payload)["status"], "blocked")
        trace = self.client.get(f"/sessions/{self.session}/trace")
        self.assertTrue(trace.json())
        self.assertNotIn(payload["resume_token"], trace.text)

    def test_unavailable_order_blocks_approval(self):
        payload = self.approval()
        with patch("workflows.resume.order_fact_from_ecommerce", return_value=None):
            self.assertEqual(self.post("/chat/resume", **payload)["status"], "blocked")

    def test_feedback_uses_original_question(self):
        question = "电子发票多久开具？"
        reply = self.ask(question)
        result = self.post(
            "/feedback/submit",
            session_id=self.session,
            user_comment="引用错了",
            original_question=question,
            observed_answer=reply["answer"],
        )
        self.assertEqual(result["record"]["backfilled_case"]["user_message"], question)
        self.assertEqual(result["record"]["attributions"][0]["module"], "RAG")


if __name__ == "__main__":
    unittest.main()
