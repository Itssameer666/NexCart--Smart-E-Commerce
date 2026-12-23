package com.web.ecom.model;

import jakarta.persistence.*;

@Entity
@Table(name = "addresses")
public class Address {

@Id
@GeneratedValue(strategy = GenerationType.IDENTITY)
private Long id;

@Column(nullable = false, length = 100)
private String fullName;

@Column(nullable = false, length = 15)
private String phone;

@Column(nullable = false, length = 255)
private String addressLine;

@Column(nullable = false, length = 100)
private String city;

@Column(nullable = false, length = 100)
private String state;

@Column(nullable = false, length = 10)
private String pincode;

@Column(length = 100)
private String addressType;

@Column(nullable = false)
private boolean defaultAddress = false;

@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "user_id", nullable = false)
private User user;

public Address() {}

public Long getId() {
return id;
}

public void setId(Long id) {
this.id = id;
}

public String getFullName() {
return fullName;
}

public void setFullName(String fullName) {
this.fullName = fullName;
}

public String getPhone() {
return phone;
}

public void setPhone(String phone) {
this.phone = phone;
}

public String getAddressLine() {
return addressLine;
}

public void setAddressLine(String addressLine) {
this.addressLine = addressLine;
}

public String getCity() {
return city;
}

public void setCity(String city) {
this.city = city;
}

public String getState() {
return state;
}

public void setState(String state) {
this.state = state;
}

public String getPincode() {
return pincode;
}

public void setPincode(String pincode) {
this.pincode = pincode;
}

public String getAddressType() {
return addressType;
}

public void setAddressType(String addressType) {
this.addressType = addressType;
}

public boolean isDefaultAddress() {
return defaultAddress;
}

public void setDefaultAddress(boolean defaultAddress) {
this.defaultAddress = defaultAddress;
}

public User getUser() {
return user;
}

public void setUser(User user) {
this.user = user;
}
}