package com.web.ecom.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.OrderItem;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long>{

}
