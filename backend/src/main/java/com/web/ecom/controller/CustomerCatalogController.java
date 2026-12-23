package com.web.ecom.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.web.ecom.model.Category;
import com.web.ecom.model.Product;
import com.web.ecom.service.CategoryService;
import com.web.ecom.service.ProductService;

@RestController
@RequestMapping("/api/catalog")
public class CustomerCatalogController {
	
	private final CategoryService categoryService;
	private final ProductService productService;
	
	public CustomerCatalogController (CategoryService categoryService,ProductService productService){
		 this.categoryService=categoryService;
		 this.productService=productService;
	}
	
	//view all categories
	@GetMapping("/categories")
	public ResponseEntity<List<Category>> getAllCategories(){
		return ResponseEntity.ok(categoryService.getAllCategory());
	}
	
	//view all product
	@GetMapping("/products")
	public ResponseEntity<List<Product>> getAllProduct(){
		return ResponseEntity.ok(productService.getAllProducts());
	}
	
	//view one product by id
	@GetMapping("/products/{id}")
	public ResponseEntity<Product> getProductById(@PathVariable Long id){
		return ResponseEntity.ok(productService.getProductById(id));
		
	}

}
