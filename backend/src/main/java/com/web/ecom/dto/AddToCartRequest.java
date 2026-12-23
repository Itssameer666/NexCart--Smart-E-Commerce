package com.web.ecom.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public class AddToCartRequest {
	@NotNull(message ="Product Id is required")
	@Positive(message ="Product Id must be greater than zero")
	private Long productId;
	@NotNull(message ="Quantity is required")
	@Positive(message="Quantity must be greater than zero ")
	private Integer quantity;
	public Long getProductId() {
		return productId;
	}
	public void setProductId(Long productId) {
		this.productId = productId;
	}
	public Integer getQuantity() {
		return quantity;
	}
	public void setQuantity(Integer quantity) {
		this.quantity = quantity;
	}
	
	
	
	

}
