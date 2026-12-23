package com.web.ecom.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class RegisterRequest {
	@NotBlank(message="Name is required")
	@Size(max=100,message="Name should be less than 100 characters")
	private String name;
	@Email(message="Enter a valid email")
	@NotBlank(message="Email is required")
	@Size(max=100,message="Email should be less than 100 characters")
	private String email;
	@NotBlank(message="Password is required")
	@Size(max=72,message="Password should be less than 72 characters")
	private String password;
	@Size(max=20,message="Contact number must be 20 characters or fewer")
	private String contact;
	@Size(max=1000,message="Address must be 1000 characters or fewer")
	private String address;
	public String getName() {
		return name;
	}
	public void setName(String name) {
		this.name = name;
	}
	public String getEmail() {
		return email;
	}
	public void setEmail(String email) {
		this.email = email;
	}
	public String getPassword() {
		return password;
	}
	public void setPassword(String password) {
		this.password = password;
	}
	public String getContact() {
		return contact;
	}
	public void setContact(String contact) {
		this.contact = contact;
	}
	public String getAddress() {
		return address;
	}
	public void setAddress(String address) {
		this.address = address;
	}
	
	

}
