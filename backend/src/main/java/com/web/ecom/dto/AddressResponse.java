package com.web.ecom.dto;

public class AddressResponse {

private Long addressId;
private String fullName;
private String phone;
private String addressLine;
private String city;
private String state;
private String pincode;
private String addressType;
private boolean defaultAddress;

public AddressResponse() {}

public Long getAddressId() {
return addressId;
}

public void setAddressId(Long addressId) {
this.addressId = addressId;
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
}
