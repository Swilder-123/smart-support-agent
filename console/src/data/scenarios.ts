type Scenario = { question: string; capability: string };

export type ScenarioSet = {
  title: string;
  description: string;
  defaultQuestion: string;
  scenarios: Scenario[];
};

const common: Scenario[] = [
  { capability: "电子发票", question: "电子发票通常多久能准备好？" },
  { capability: "商品与库存", question: "降噪耳机现在的标价、活动价和库存分别是多少？" },
  { capability: "优惠规则", question: "618 大促满减和金卡会员券能不能叠加？" },
  { capability: "会员信息", question: "我是谁？" },
];

const orders: Scenario[] = [
  { capability: "物流查询", question: "请帮我查一下订单 SO20260602103000009-a1000009 的物流" },
  { capability: "未发货退款", question: "SO20260601090000008-a1000008 还没发货，我现在能退款吗？" },
  { capability: "退款进度", question: "查 SO20260602103000009-a1000009 的退款进度" },
  { capability: "签收后退货", question: "SO20260712090000010-a1000010 已签收，我想七天无理由退货" },
];

export function getScenarios(userId: string): ScenarioSet {
  const scenarios = userId === "U1001" ? [...orders, ...common] : common;
  return {
    title: "常见问题",
    description: "点击问题填入输入框",
    defaultQuestion: "",
    scenarios,
  };
}
