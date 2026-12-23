package com.web.ecom.service;

import java.util.List;


import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.web.ecom.model.Category;
import com.web.ecom.repository.CategoryRepository;


@Service
public class CategoryService {
	@Autowired
	private CategoryRepository crepo;
	
	//add category
	public Category addCategory(Category category) {
		return crepo.save(category);
	}
	
	//getAll
	public List<Category> getAllCategory(){
		return crepo.findAll();
	}
	
	//get 
	public Category getCategoryById(Long id) {
		return crepo.findById(id).orElseThrow(()-> new RuntimeException("Category not found"));
	}
	
	//update 
	public Category updateCategory(Long id,Category category) {
		Category existingCategory=crepo.findById(id).orElseThrow(()-> new RuntimeException("Category not found"));
		existingCategory.setCategoryName(category.getCategoryName());
		existingCategory.setDescription(category.getDescription());
		
		return crepo.save(existingCategory);
	}
	
	//delete
	public void deleteCategory(Long id) {
		crepo.deleteById(id);
	}

}
