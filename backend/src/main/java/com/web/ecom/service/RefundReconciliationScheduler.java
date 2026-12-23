package com.web.ecom.service;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.razorpay.RazorpayException;
import com.web.ecom.model.Payment;
import com.web.ecom.repository.PaymentRepository;

@Component
public class RefundReconciliationScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(RefundReconciliationScheduler.class);

    private final PaymentRepository paymentRepository;
    private final OrderService orderService;

    public RefundReconciliationScheduler(
            PaymentRepository paymentRepository,
            OrderService orderService) {

        this.paymentRepository = paymentRepository;
        this.orderService = orderService;
    }

    // Runs every 5 minutes
    @Scheduled(fixedDelay = 300000)
    public void reconcilePendingRefunds() {

        List<Payment> pendingRefunds =
                paymentRepository
                        .findByRefundStatusIgnoreCaseAndRazorpayRefundIdIsNotNull(
                                "PENDING");

        if (pendingRefunds.isEmpty()) {
            logger.info("No pending refunds found.");
            return;
        }

        logger.info("Found {} pending refund(s).",
                pendingRefunds.size());

        for (Payment payment : pendingRefunds) {

            try {
                Long orderId = payment.getOrder().getId();

                orderService.reconcileRefundStatus(orderId);

                logger.info(
                        "Refund reconciliation completed for order ID: {}",
                        orderId);

            } catch (RazorpayException e) {

                logger.error(
                        "Razorpay error while reconciling a refund: {}",
                        e.getMessage());

            } catch (Exception e) {

                logger.error(
                        "Error while reconciling a pending refund: {}",
                        e.getMessage(), e);
            }
        }
    }
}