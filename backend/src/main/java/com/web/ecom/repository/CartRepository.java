package com.web.ecom.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.Cart;

public interface CartRepository extends JpaRepository<Cart, Long>{
	Optional<Cart> findByUser_Id(Long userId);

}
