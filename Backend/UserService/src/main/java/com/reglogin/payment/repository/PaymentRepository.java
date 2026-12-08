package com.reglogin.payment.repository;

import com.reglogin.payment.entity.Payment;
import com.reglogin.payment.entity.PaymentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByRazorpayOrderId(String razorpayOrderId);
    Optional<Payment> findByRazorpayPaymentId(String razorpayPaymentId);

    /** Latest payment attempt for an order, used by the admin order view. */
    Optional<Payment> findFirstByOrder_OrderIdOrderByCreatedAtDesc(Long orderId);

    /** Real captured revenue only; cancelled/refunded/failed payments are excluded. */
    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.status = :status")
    BigDecimal sumByStatus(@Param("status") PaymentStatus status);

    long countByStatus(PaymentStatus status);

    boolean existsByUser_UserId(Long userId);
}
