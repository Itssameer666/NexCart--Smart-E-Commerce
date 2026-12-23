package com.web.ecom.dto;

public class PaymentFailureRequest {

private Long orderId;
private String razorpayPaymentId;

public PaymentFailureRequest() {
}

public Long getOrderId() {
return orderId;
}

public void setOrderId(Long orderId) {
this.orderId = orderId;
}

public String getRazorpayPaymentId() {
return razorpayPaymentId;
}

public void setRazorpayPaymentId(String razorpayPaymentId) {
this.razorpayPaymentId = razorpayPaymentId;
}
}