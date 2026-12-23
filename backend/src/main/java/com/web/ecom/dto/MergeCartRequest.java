package com.web.ecom.dto;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

public class MergeCartRequest {
	@NotNull(message="Cart items are required")
	@NotEmpty(message = "Cart must contain at least one item")
	private List<@Valid AddToCartRequest> items;

	public List<AddToCartRequest> getItems() {
		return items;
	}

	public void setItems(List<AddToCartRequest> items) {
		this.items = items;
	}
	
	

}
