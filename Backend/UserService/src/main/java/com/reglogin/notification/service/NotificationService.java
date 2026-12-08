package com.reglogin.notification.service;

import com.reglogin.order.entity.Order;
import com.reglogin.order.entity.OrderItem;
import com.reglogin.order.entity.OrderStatus;
import com.reglogin.order.entity.PaymentMethod;
import com.reglogin.payment.entity.Payment;
import com.reglogin.payment.repository.PaymentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * Builds the customer-facing order emails and hands them to the async
 * {@link EmailDispatcher}.
 *
 * <p>Everything is composed synchronously while the order's JPA session is
 * still open, so the detached async task only ever receives plain strings.
 * Building an email can never fail the checkout: any problem is logged and the
 * order continues.</p>
 *
 * <p>Content is limited to what the customer needs: order number, products,
 * quantity, amount, payment/order status and the delivery name/address that the
 * customer themselves supplied. No password, token, payment id or signature is
 * ever included.</p>
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, HH:mm", Locale.ENGLISH);

    private final EmailDispatcher dispatcher;
    private final PaymentRepository paymentRepository;
    private final String siteUrl;

    public NotificationService(EmailDispatcher dispatcher,
                               PaymentRepository paymentRepository,
                               @Value("${app.site.url:http://localhost:5173}") String siteUrl) {
        this.dispatcher = dispatcher;
        this.paymentRepository = paymentRepository;
        this.siteUrl = trimTrailingSlash(siteUrl);
    }

    /** Sent right after checkout, while the order is still awaiting payment. */
    public void orderPlaced(Order order) {
        try {
            if (order == null) {
                return;
            }
            String subject = "GlowBerrie order " + order.getOrderNumber() + " received";
            // Passing the status avoids a repository query (and a possible
            // flush) inside the checkout transaction just to compose an email.
            boolean cashOnDelivery = order.getPaymentMethod() == PaymentMethod.COD;
            String opening = cashOnDelivery
                    ? "Thank you for shopping with GlowBerrie. We have received your "
                            + "cash-on-delivery order and will prepare it for delivery. Please keep "
                            + money(order.getTotalAmount()) + " ready to pay when it arrives."
                    : "Thank you for shopping with GlowBerrie. We have received your order "
                            + "and will confirm it as soon as the payment is completed.";
            String payment = cashOnDelivery ? "PENDING (cash due on delivery)" : "NOT_STARTED";
            String body = compose(order, opening, null, payment);
            dispatch(order, subject, body);
        } catch (Exception ex) {
            log.error("Could not compose the order-received email for order {}",
                    order == null ? "?" : order.getOrderId(), ex);
        }
    }

    /** Sent whenever the order status changes (payment confirmation, shipping, cancellation...). */
    public void orderStatusChanged(Order order, OrderStatus from, OrderStatus to) {
        orderStatusChanged(order, from, to, null);
    }

    /**
     * @param reason customer-safe cancellation reason (never internal data)
     */
    public void orderStatusChanged(Order order, OrderStatus from, OrderStatus to, String reason) {
        try {
            if (order == null || to == null) {
                return;
            }
            String subject = "GlowBerrie order " + order.getOrderNumber()
                    + " is now " + to.name().toLowerCase(Locale.ROOT);
            String body = compose(order, statusMessage(order, to), reason);
            dispatch(order, subject, body);
        } catch (Exception ex) {
            log.error("Could not compose the order-status email for order {}",
                    order == null ? "?" : order.getOrderId(), ex);
        }
    }

    private void dispatch(Order order, String subject, String body) {
        if (order.getUser() == null) {
            log.warn("Order {} has no customer, skipping email", order.getOrderId());
            return;
        }
        String to = order.getUser().getEmail();
        if (to == null || to.isBlank()) {
            log.info("Order {} customer has no email address, skipping email", order.getOrderId());
            return;
        }
        dispatcher.send(to.trim(), subject, body);
    }

    private String compose(Order order, String opening, String reason) {
        return compose(order, opening, reason, paymentStatus(order));
    }

    private String compose(Order order, String opening, String reason, String payment) {
        StringBuilder body = new StringBuilder();
        String username = order.getUser() != null && order.getUser().getUsername() != null
                ? order.getUser().getUsername()
                : "there";

        body.append("Hello ").append(username).append(",\n\n");
        body.append(opening).append("\n\n");

        body.append("Order number: ").append(order.getOrderNumber()).append('\n');
        body.append("Order status: ").append(name(order.getStatus())).append('\n');
        body.append("Payment status: ").append(payment).append('\n');
        if (order.getCreatedAt() != null) {
            body.append("Placed: ").append(order.getCreatedAt().format(DATE_FORMAT)).append('\n');
        }
        if (reason != null && !reason.isBlank()) {
            body.append("Reason: ").append(reason).append('\n');
        }
        body.append('\n');

        List<OrderItem> items = order.getItems();
        if (items != null && !items.isEmpty()) {
            body.append("Items\n");
            for (OrderItem item : items) {
                body.append("  - ")
                        .append(item.getQuantity())
                        .append(" x ")
                        .append(item.getProductName())
                        .append("  ")
                        .append(money(item.getSubtotal()))
                        .append('\n');
            }
            body.append('\n');
        }

        body.append("Order total: ").append(money(order.getTotalAmount())).append('\n');

        if (order.getShippingName() != null && !order.getShippingName().isBlank()) {
            body.append("Delivery name: ").append(order.getShippingName()).append('\n');
        }
        if (order.getShippingAddress() != null && !order.getShippingAddress().isBlank()) {
            body.append("Delivery address: ").append(order.getShippingAddress().replaceAll("\\s+", " ").trim())
                    .append('\n');
        }

        body.append("\nView your order: ").append(siteUrl).append("/orders.html?order=")
                .append(order.getOrderId()).append("\n\n");
        body.append("If you did not place this order, please reply to this email immediately.\n\n");
        body.append("GlowBerrie\nSkincare & Beauty\n");
        return body.toString();
    }

    private String paymentStatus(Order order) {
        if (order.getOrderId() == null) {
            return "NOT_STARTED";
        }
        try {
            return paymentRepository.findFirstByOrder_OrderIdOrderByCreatedAtDesc(order.getOrderId())
                    .map(Payment::getStatus)
                    .map(Enum::name)
                    .orElse("NOT_STARTED");
        } catch (Exception ex) {
            log.warn("Could not read the payment status for order {}", order.getOrderId(), ex);
            return "UNKNOWN";
        }
    }

    private static String name(OrderStatus status) {
        return status == null ? "UNKNOWN" : status.name();
    }

    private static String statusMessage(Order order, OrderStatus status) {
        if (status == null) {
            return "Your order has been updated.";
        }
        boolean cashOnDelivery = order != null && order.getPaymentMethod() == PaymentMethod.COD;
        switch (status) {
            case CONFIRMED:
                return cashOnDelivery
                        ? "Your cash-on-delivery order is confirmed. Please keep the amount ready when it arrives."
                        : "Your payment was received and your order is confirmed.";
            case PROCESSING:
                return "Your order is being prepared for dispatch.";
            case SHIPPED:
                return "Your order has been shipped.";
            case DELIVERED:
                return cashOnDelivery
                        ? "Your order has been delivered. Thank you for paying on delivery."
                        : "Your order has been delivered. We hope you enjoy it.";
            case CANCELLED:
                return "Your order has been cancelled.";
            case REFUNDED:
                return "Your order has been refunded.";
            case PENDING:
            default:
                return "Your order is awaiting payment.";
        }
    }

    private static String money(BigDecimal value) {
        if (value == null) {
            return "-";
        }
        DecimalFormat format = new DecimalFormat("#,##0.00",
                DecimalFormatSymbols.getInstance(Locale.US));
        return "INR " + format.format(value);
    }

    private static String trimTrailingSlash(String value) {
        if (value == null || value.isBlank()) {
            return "http://localhost:5173";
        }
        return value.replaceAll("/+$", "");
    }
}
