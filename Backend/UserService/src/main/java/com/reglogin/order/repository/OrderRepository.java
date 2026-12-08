package com.reglogin.order.repository;

import com.reglogin.order.entity.Order;
import com.reglogin.user.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long> {
    @Override
    java.util.List<Order> findAll();
    List<Order> findByUserOrderByCreatedAtDesc(User user);
    Optional<Order> findByOrderNumber(String orderNumber);
    long countByStatus(com.reglogin.order.entity.OrderStatus status);

    /** Recent orders for the admin dashboard, newest first. */
    List<Order> findTop5ByOrderByCreatedAtDesc();

    /**
     * Serialises status transitions for one order. Two concurrent cancels (for
     * example the customer's browser and the admin panel) therefore cannot both
     * restore stock for the same order.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.orderId = :orderId")
    Optional<Order> findByIdForUpdate(@Param("orderId") Long orderId);
}
