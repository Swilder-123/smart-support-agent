package com.smartsupport.ecommerce.repository;

import com.smartsupport.ecommerce.entity.OrderEntity;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<OrderEntity, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<OrderEntity> findLockedByOrderNoAndUserId(String orderNo, String userId);

    Optional<OrderEntity> findByOrderNo(String orderNo);

    Optional<OrderEntity> findByOrderNoAndUserId(String orderNo, String userId);

    List<OrderEntity> findByUserIdOrderByCreatedAtDesc(String userId);

    List<OrderEntity> findByUserIdAndStatusOrderByCreatedAtDesc(String userId, String status);
}
