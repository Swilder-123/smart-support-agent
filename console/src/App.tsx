import { FormEvent, useEffect, useState } from "react";

import { isAgentFeatureEnabled } from "./adapters/agentResponseAdapter";
import { EvaluationPanel } from "./components/EvaluationPanel";
import { MessageList } from "./components/MessageList";
import { SampleQuestions } from "./components/SampleQuestions";
import { TracePanel } from "./components/TracePanel";
import { getScenarios } from "./data/scenarios";
import { useAgentChat } from "./hooks/useAgentChat";
import type { AgentCapabilityManifest, ChatResponse, DemoUser, DemoUserCreatePayload, ReasoningView } from "./types/api";

type TraceToggles = {
  tools: boolean;
  rag: boolean;
  summary: boolean;
};

export default function App() {
  const {
    users,
    selectedUser,
    selectedUserId,
    messages,
    isLoading,
    isResuming,
    isEvaluating,
    isSubmittingFeedback,
    isCreatingUser,
    activeResponse,
    traceEvents,
    evalReport,
    evalError,
    feedbackReport,
    feedbackError,
    resumeResult,
    agentBaseUrl,
    agentCapabilities,
    capabilitiesError,
    selectUser,
    createUser,
    sendMessage,
    resumeWorkflow,
    runEval,
    submitFeedback,
  } = useAgentChat();
  const scenarioSet = getScenarios(selectedUserId);
  const [draft, setDraft] = useState(scenarioSet.defaultQuestion);
  const [toggles, setToggles] = useState<TraceToggles>({
    tools: false,
    rag: false,
    summary: false,
  });
  const availablePanels = {
    tools: isAgentFeatureEnabled(agentCapabilities, "tool_calls"),
    rag: isAgentFeatureEnabled(agentCapabilities, "rag_citations"),
    summary: isAgentFeatureEnabled(agentCapabilities, "reasoning_summary"),
  };
  const reasoningView: ReasoningView = toggles.summary ? "summary" : "off";

  useEffect(() => {
    setDraft(scenarioSet.defaultQuestion);
  }, [selectedUserId, scenarioSet.defaultQuestion]);

  useEffect(() => {
    setToggles((current) => ({
      tools: current.tools && availablePanels.tools,
      rag: current.rag && availablePanels.rag,
      summary: current.summary && availablePanels.summary,
    }));
  }, [availablePanels.tools, availablePanels.rag, availablePanels.summary]);

  function togglePanel(key: keyof TraceToggles) {
    if (!availablePanels[key]) {
      return;
    }
    setToggles((current) => ({ ...current, [key]: !current[key] }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isLoading || !draft.trim()) {
      return;
    }
    const message = draft.trim();
    setDraft("");
    await sendMessage(message, reasoningView);
  }

  async function handleClarificationCandidateSelect(candidateValue: string) {
    if (isLoading || !candidateValue.trim()) {
      return;
    }
    const followUp = buildClarificationFollowUp(candidateValue.trim(), activeResponse);
    setDraft(followUp);
    await sendMessage(followUp, reasoningView);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Customer Support Console</p>
          <h1>智能客服Agent · 客服工作台</h1>
        </div>
        <p>查询订单与商品，核对知识来源，处理售后审批。</p>
      </header>

      <AgentTargetBanner baseUrl={agentBaseUrl} capabilities={agentCapabilities} error={capabilitiesError} />

      <UserSwitcher
        users={users}
        selectedUserId={selectedUserId}
        selectedUser={selectedUser}
        isCreatingUser={isCreatingUser}
        onSelectUser={selectUser}
        onCreateUser={createUser}
      />

      <section className="top-grid" aria-label="对话与调试">
        <MessageList messages={messages} isLoading={isLoading} />
        <TracePanel
          response={activeResponse}
          traces={traceEvents}
          selectedReasoningView={reasoningView}
          toggles={toggles}
          resumeResult={resumeResult}
          isResuming={isResuming}
          isChatLoading={isLoading}
          capabilities={agentCapabilities}
          onClarificationCandidateSelect={handleClarificationCandidateSelect}
          onResumeWorkflow={resumeWorkflow}
        />
      </section>

      <section className="bottom-grid" aria-label="输入与示例">
        <form className="panel composer-panel" onSubmit={handleSubmit}>
          <div className="panel-header">
            <span>输入用户问题</span>
            <small>可选择右侧常见问题，修改后发送</small>
          </div>

          <textarea
            id="question"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={isLoading}
            rows={4}
            placeholder="例如：SO20260601090000008-a1000008 还没发货，我现在能退款吗？"
          />

          <div className="composer-actions">
            <div className="switch-group">
              <div className="trace-switch" aria-label="显示详情">
                <button
                  className={toggles.tools ? "active" : ""}
                  disabled={!availablePanels.tools}
                  onClick={() => togglePanel("tools")}
                  type="button"
                  aria-pressed={toggles.tools}
                >
                  <span>工具调用</span>
                  <small>{availablePanels.tools ? "查看工具参数与结果" : "当前版本未开放"}</small>
                </button>
                <button
                  className={toggles.rag ? "active" : ""}
                  disabled={!availablePanels.rag}
                  onClick={() => togglePanel("rag")}
                  type="button"
                  aria-pressed={toggles.rag}
                >
                  <span>RAG 引用</span>
                  <small>{availablePanels.rag ? "查看规则与出处" : "当前版本未开放"}</small>
                </button>
                <button
                  className={toggles.summary ? "active" : ""}
                  disabled={!availablePanels.summary}
                  onClick={() => togglePanel("summary")}
                  type="button"
                  aria-pressed={toggles.summary}
                >
                  <span>执行摘要</span>
                  <small>{availablePanels.summary ? "查看意图与下一步" : "当前版本未开放"}</small>
                </button>
              </div>
            </div>
            <button className="submit-button" disabled={isLoading} type="submit">
              {isLoading ? "处理中..." : "发送给 Agent"}
            </button>
          </div>
        </form>

        <SampleQuestions scenarioSet={scenarioSet} disabled={isLoading} onSelect={setDraft} />
      </section>

      <EvaluationPanel
        key={selectedUserId}
        report={evalReport}
        error={evalError}
        feedbackReport={feedbackReport}
        feedbackError={feedbackError}
        isEvaluating={isEvaluating}
        isSubmittingFeedback={isSubmittingFeedback}
        capabilities={agentCapabilities}
        onRunEval={runEval}
        onSubmitFeedback={submitFeedback}
      />
    </main>
  );
}

function AgentTargetBanner({
  baseUrl,
  capabilities,
  error,
}: {
  baseUrl: string;
  capabilities: AgentCapabilityManifest;
  error?: string;
}) {
  const version = capabilities.agent?.version || "unknown";
  const enabledFeatures = Object.entries(capabilities.features ?? {}).filter(([, enabled]) => enabled).length;
  const totalFeatures = Object.keys(capabilities.features ?? {}).length;

  return (
    <section className="capability-banner" aria-label="当前 Agent 能力配置">
      <div>
        <strong>{capabilities.agent?.name ?? "智能客服Agent"}</strong>
        <span>
          v{version} · {baseUrl}
        </span>
      </div>
      <div className="capability-banner-meta">
        <span>{totalFeatures ? `${enabledFeatures}/${totalFeatures} 项能力开放` : "未声明能力"}</span>
        {error ? <span className="capability-warning">{error}</span> : null}
      </div>
    </section>
  );
}

function buildClarificationFollowUp(candidateValue: string, response?: ChatResponse) {
  const clarificationField = stringValue((response?.clarification as Record<string, unknown> | undefined)?.clarification_field);
  const intent = response?.intent ?? stringValue(response?.session_state.intent);
  if (clarificationField === "sku") {
    return `查 ${candidateValue} 的库存和价格`;
  }
  if (intent === "refund_status_query" || intent?.includes("refund")) {
    return `查 ${candidateValue} 的退款进度`;
  }
  if (intent === "order_query" || intent?.includes("order")) {
    return `查 ${candidateValue} 的物流到哪了`;
  }
  return `我选择 ${candidateValue}`;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function UserSwitcher({
  users,
  selectedUserId,
  selectedUser,
  isCreatingUser,
  onSelectUser,
  onCreateUser,
}: {
  users: DemoUser[];
  selectedUserId: string;
  selectedUser: DemoUser;
  isCreatingUser: boolean;
  onSelectUser: (userId: string) => void;
  onCreateUser: (payload: DemoUserCreatePayload) => Promise<void>;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [form, setForm] = useState<DemoUserCreatePayload>({
    userId: "",
    nickname: "",
    memberLevel: "normal",
    riskLevel: "low",
    preferredCategories: "",
    preferredDelivery: "",
    budgetMin: undefined,
    budgetMax: undefined,
    invoiceRequired: false,
  });
  const selectedPreferences = selectedUser.preferences;

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!form.userId.trim() || !form.nickname.trim()) {
      return;
    }
    await onCreateUser({
      ...form,
      userId: form.userId.trim(),
      nickname: form.nickname.trim(),
      preferredCategories: form.preferredCategories?.trim(),
      preferredDelivery: form.preferredDelivery?.trim(),
    });
    setIsAdding(false);
    setForm({
      userId: "",
      nickname: "",
      memberLevel: "normal",
      riskLevel: "low",
      preferredCategories: "",
      preferredDelivery: "",
      budgetMin: undefined,
      budgetMax: undefined,
      invoiceRequired: false,
    });
  }

  return (
    <section className="panel user-panel" aria-label="当前客户">
      <div className="panel-header">
        <span>当前客户</span>
        <small>每位客户的会话和执行记录独立保存</small>
      </div>
      <div className="user-layout">
        <div className="user-tabs">
          {users.map((user) => (
            <button
              key={user.profile.userId}
              type="button"
              className={user.profile.userId === selectedUserId ? "active" : ""}
              onClick={() => onSelectUser(user.profile.userId)}
            >
              <strong>{user.profile.nickname}</strong>
              <small>
                {user.profile.userId} · {user.profile.memberLevel} · risk {user.profile.riskLevel}
              </small>
            </button>
          ))}
          <button type="button" className={isAdding ? "active add-user" : "add-user"} onClick={() => setIsAdding((value) => !value)}>
            <strong>新增用户</strong>
            <small>创建测试客户</small>
          </button>
        </div>
        <div className="user-summary">
          <strong>
            {selectedUser.profile.nickname} / {selectedUser.profile.userId}
          </strong>
          <span>
            偏好：{selectedPreferences.preferredCategories || "未设置"} · 配送：
            {selectedPreferences.preferredDelivery || "未设置"} · 预算：
            {formatBudget(selectedPreferences.budgetMin, selectedPreferences.budgetMax)}
          </span>
        </div>
      </div>
      {isAdding ? (
        <form className="new-user-form" onSubmit={handleCreate}>
          <input
            value={form.userId}
            onChange={(event) => setForm((current) => ({ ...current, userId: event.target.value }))}
            placeholder="用户 ID，例如 U2001"
          />
          <input
            value={form.nickname}
            onChange={(event) => setForm((current) => ({ ...current, nickname: event.target.value }))}
            placeholder="昵称"
          />
          <select value={form.memberLevel} onChange={(event) => setForm((current) => ({ ...current, memberLevel: event.target.value }))}>
            <option value="normal">normal</option>
            <option value="silver">silver</option>
            <option value="gold">gold</option>
          </select>
          <select value={form.riskLevel} onChange={(event) => setForm((current) => ({ ...current, riskLevel: event.target.value }))}>
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
          </select>
          <input
            value={form.preferredCategories}
            onChange={(event) => setForm((current) => ({ ...current, preferredCategories: event.target.value }))}
            placeholder="偏好品类"
          />
          <input
            value={form.preferredDelivery}
            onChange={(event) => setForm((current) => ({ ...current, preferredDelivery: event.target.value }))}
            placeholder="配送偏好"
          />
          <input
            type="number"
            value={form.budgetMin ?? ""}
            onChange={(event) =>
              setForm((current) => ({ ...current, budgetMin: event.target.value ? Number(event.target.value) : undefined }))
            }
            placeholder="预算下限"
          />
          <input
            type="number"
            value={form.budgetMax ?? ""}
            onChange={(event) =>
              setForm((current) => ({ ...current, budgetMax: event.target.value ? Number(event.target.value) : undefined }))
            }
            placeholder="预算上限"
          />
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(form.invoiceRequired)}
              onChange={(event) => setForm((current) => ({ ...current, invoiceRequired: event.target.checked }))}
            />
            <span>偏好电子发票</span>
          </label>
          <button type="submit" disabled={isCreatingUser}>
            {isCreatingUser ? "创建中..." : "创建用户"}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function formatBudget(min?: number | null, max?: number | null) {
  if (typeof min === "number" && typeof max === "number") {
    return `${min}-${max}`;
  }
  if (typeof min === "number") {
    return `${min}+`;
  }
  if (typeof max === "number") {
    return `<=${max}`;
  }
  return "未设置";
}
