package com.smartsupport.ecommerce.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.servers.Server;
import java.util.Collections;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ApiDocumentationConfig {

    @Bean
    public OpenAPI ecommerceOpenApi() {
        return new OpenAPI()
            .info(new Info()
                .title("智能客服Agent 业务 API")
                .version("v1")
                .description("智能客服Agent的业务后端接口文档"))
            .servers(Collections.singletonList(new Server().url("/").description("Current deployment base URL")));
    }
}
