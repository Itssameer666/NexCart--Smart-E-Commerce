package com.web.ecom.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.web.ecom.model.Payment;

import jakarta.persistence.LockModeType;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByOrder_Id(Long orderId);
   
    Optional<Payment> findByRazorpayOrderId(String razorpayOrderId);
   
    @EntityGraph(attributePaths = "order")
    List<Payment> findByRefundStatusIgnoreCaseAndRazorpayRefundIdIsNotNull(
            String refundStatus);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.order.id = :orderId")
    Optional<Payment> findByOrder_IdForUpdate(
            @Param("orderId") Long orderId);

}