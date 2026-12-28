package com.smartsupport.ecommerce.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.smartsupport.ecommerce.dto.AgentChatRequest;

public interface CustomerServiceAgentClient {

    JsonNode chat(AgentChatRequest request);
}
