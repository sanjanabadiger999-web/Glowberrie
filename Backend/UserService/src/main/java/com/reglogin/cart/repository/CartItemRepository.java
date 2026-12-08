package com.reglogin.cart.repository;

import com.reglogin.cart.entity.CartItem;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CartItemRepository extends JpaRepository<CartItem, Long> {

    List<CartItem> findByCart_CartIdOrderByItemIdAsc(Long cartId);

    /**
     * Checkout reads the lines with a row lock. A plain read would use the
     * transaction's REPEATABLE READ snapshot, so a second simultaneous checkout
     * could still see cart lines that the first one already deleted and fail on
     * flush with a StaleObjectStateException. FOR UPDATE reads the latest
     * committed rows after the cart-row lock has serialised the checkouts.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT ci FROM CartItem ci WHERE ci.cart.cartId = :cartId ORDER BY ci.itemId ASC")
    List<CartItem> findByCart_CartIdOrderByItemIdAscForUpdate(@Param("cartId") Long cartId);

    Optional<CartItem> findByCart_CartIdAndProductId(Long cartId, Long productId);

    /** Used by admin delete: never orphan a live cart row. */
    boolean existsByProductId(Long productId);

    void deleteByCart_CartId(Long cartId);

    /**
     * Cart badge count = SUM(quantity), not the number of distinct products.
     * Adding quantity 3 of one product therefore reports a count of 3.
     * Returns 0 for a customer who has no cart at all.
     */
    @Query("select coalesce(sum(i.quantity), 0) from CartItem i where i.cart.userId = :userId")
    int sumQuantityByUserId(@Param("userId") Long userId);
}