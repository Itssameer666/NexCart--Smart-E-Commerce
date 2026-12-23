package com.web.ecom.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

import com.web.ecom.model.Order;

public interface OrderRepository extends JpaRepository<Order, Long> {

List<Order> findByUser_IdOrderByOrderDateDesc(Long userId);

Optional<Order> findByIdAndUser_Id(Long orderId, Long userId);

List<Order> findByOrderStatusAndOrderDateBefore(
String orderStatus, LocalDateTime cutoff);

// Lock an order belonging to a particular customer
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("SELECT o FROM Order o WHERE o.id = :orderId AND o.user.id = :userId")
Optional<Order> findByIdAndUser_IdForUpdate(
@Param("orderId") Long orderId,
@Param("userId") Long userId);

// Lock an order for internal operations such as refund reconciliation
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("SELECT o FROM Order o WHERE o.id = :orderId")
Optional<Order> findByIdForUpdate(@Param("orderId") Long orderId);
}