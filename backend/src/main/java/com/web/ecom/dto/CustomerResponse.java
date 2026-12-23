package com.web.ecom.dto;

public class CustomerResponse {

private Long id;
private String name;
private String email;
private String contact;
private String address;
private String role="CUSTOMER";

public CustomerResponse() {
}

public Long getId() {
return id;
}

public void setId(Long id) {
this.id = id;
}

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

public String getRole() {
	return role;
}

public void setRole(String role) {
	this.role = role;
}



}