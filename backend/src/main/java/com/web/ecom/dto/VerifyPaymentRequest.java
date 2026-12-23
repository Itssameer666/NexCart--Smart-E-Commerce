package com.web.ecom.dto;

public class VerifyPaymentRequest {

private Long orderId;
private String razorpayOrderId;
private String razorpayPaymentId;
private String razorpaySignature;

public VerifyPaymentRequest() {
}

public Long getOrderId() {
return orderId;
}

public void setOrderId(Long orderId) {
this.orderId = orderId;
}

public String getRazorpayOrderId() {
return razorpayOrderId;
}

public void setRazorpayOrderId(String razorpayOrderId) {
this.razorpayOrderId = razorpayOrderId;
}

public String getRazorpayPaymentId() {
return razorpayPaymentId;
}

public void setRazorpayPaymentId(String razorpayPaymentId) {
this.razorpayPaymentId = razorpayPaymentId;
}

public String getRazorpaySignature() {
return razorpaySignature;
}

public void setRazorpaySignature(String razorpaySignature) {
this.razorpaySignature = razorpaySignature;
}
}
