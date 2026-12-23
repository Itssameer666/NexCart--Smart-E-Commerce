package com.web.ecom.controller;

import java.util.List;


import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.web.ecom.model.Category;
import com.web.ecom.service.CategoryService;



@RestController
@RequestMapping("/api/auth/category")
public class CategoryController {
	@Autowired
	private CategoryService cservice;
	@PostMapping("/add")
	public Category saveCategory(@RequestBody Category category) {
		return cservice.addCategory(category);
	}
	@GetMapping("/getAll")
	public List<Category> getAllCategories(){
		return cservice.getAllCategory();
	}
	
	 @GetMapping("/get/{id}")
	 public ResponseEntity<Category> getCategoryById(@PathVariable Long id){
		 Category category=cservice.getCategoryById(id);
		 if(category!=null) {
			 return ResponseEntity.ok(category);
		 }
		 else {
			 return ResponseEntity.notFound().build();
		 }
	 }
	 @PutMapping("/update/{id}")
	 public Category updateCategory(@PathVariable Long id,@RequestBody Category category){
			 return cservice.updateCategory(id,category); 
	 }
	 
	 @DeleteMapping("/delete/{id}")
	 public ResponseEntity<String> deleteCategory(@PathVariable Long id){
		 Category category=cservice.getCategoryById(id);
		 if(category!=null) {
			 cservice.deleteCategory(id);
			 return ResponseEntity.ok("Category delete successfully");
		 }
		 else {
			 return ResponseEntity.ok("Category not found");
		 }
	 }

}
