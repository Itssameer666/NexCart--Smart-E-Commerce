package com.web.ecom.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.CartItem;

public interface CartItemRepository extends JpaRepository<CartItem, Long>{
	
	Optional<CartItem> findByCart_IdAndProduct_Id(Long cartId,Long productId);
	

}
