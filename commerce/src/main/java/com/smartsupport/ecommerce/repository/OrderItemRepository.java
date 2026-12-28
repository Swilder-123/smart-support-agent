package com.smartsupport.ecommerce.repository;

import com.smartsupport.ecommerce.entity.OrderEntity;
import com.smartsupport.ecommerce.entity.OrderItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    List<OrderItem> findByOrderEntity(OrderEntity orderEntity);
}
