package com.web.ecom.service;

import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.razorpay.RazorpayException;
import com.web.ecom.model.Order;
import com.web.ecom.repository.OrderRepository;

@Service
public class AbandonedOrderCleanupService {

    private static final Logger logger =
            LoggerFactory.getLogger(AbandonedOrderCleanupService.class);

    private final OrderRepository orderRepository;
    private final OrderService orderService;

    public AbandonedOrderCleanupService(
            OrderRepository orderRepository,
            OrderService orderService) {

        this.orderRepository = orderRepository;
        this.orderService = orderService;
    }

    // Run every 10 minutes
    @Scheduled(fixedDelay = 300000)
    public void reconcilePendingPayments() {

        // Check orders that have been waiting for at least 5 minutes
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(5);

        List<Order> pendingOrders =
                orderRepository.findByOrderStatusAndOrderDateBefore(
                        "PAYMENT_PENDING", cutoff);

        for (Order order : pendingOrders) {

            try {

                boolean reconciled =
                        orderService.reconcileRazorpayPayment(order.getId());

                if (reconciled) {

                    logger.info(
                            "Payment successfully reconciled for order ID: {}",
                            order.getId());

                } else {

                    logger.info(
                            "No eligible captured payment found for order ID: {}",
                            order.getId());
                }

            } catch (RazorpayException e) {

                logger.error(
                        "Unable to fetch payment details from Razorpay for order ID: {}",
                        order.getId(), e);

            } catch (RuntimeException e) {

                logger.error(
                        "Payment reconciliation failed for order ID: {}",
                        order.getId(), e);
            }
        }

        logger.info(
                "Payment reconciliation scan completed. Total pending orders checked: {}",
                pendingOrders.size());
    }
}

