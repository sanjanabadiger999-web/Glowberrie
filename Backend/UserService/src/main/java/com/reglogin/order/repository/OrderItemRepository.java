package com.reglogin.order.repository;

import com.reglogin.order.entity.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    /** Order history must remain intact even if a catalog product is retired. */
    boolean existsByProductId(Integer productId);
}
