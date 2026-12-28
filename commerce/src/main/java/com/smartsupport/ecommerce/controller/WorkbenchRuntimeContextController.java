package com.smartsupport.ecommerce.controller;

import com.smartsupport.ecommerce.dto.ApiResponse;
import com.smartsupport.ecommerce.dto.RuntimeOrderContextResponse;
import com.smartsupport.ecommerce.service.RuntimeOrderContextService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Workbench", description = "查询工作台用户的订单上下文")
@Profile("workbench")
@RestController
@RequestMapping("/api/workbench/users")
public class WorkbenchRuntimeContextController {

    private final RuntimeOrderContextService runtimeOrderContextService;

    public WorkbenchRuntimeContextController(RuntimeOrderContextService runtimeOrderContextService) {
        this.runtimeOrderContextService = runtimeOrderContextService;
    }

    @GetMapping("/{userId}/order-context")
    @Operation(
        summary = "List sanitized order context",
        description = "仅在 workbench Profile 下提供测试用户订单安全摘要；生产客服网关仍以登录态身份构造上下文"
    )
    public ApiResponse<RuntimeOrderContextResponse> listOrderContext(
        @PathVariable String userId,
        @RequestParam(value = "month", required = false) Integer month,
        @RequestParam(value = "limit", required = false) Integer limit) {
        return ApiResponse.success(runtimeOrderContextService.loadCurrentUserOrders(userId, month, limit));
    }
}
