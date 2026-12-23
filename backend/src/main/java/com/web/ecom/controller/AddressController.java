package com.web.ecom.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import jakarta.validation.Valid;

import com.web.ecom.dto.AddressRequest;
import com.web.ecom.dto.AddressResponse;
import com.web.ecom.service.AddressService;

@RestController
@RequestMapping("/api/customer/addresses")
public class AddressController {

    private final AddressService addressService;

    public AddressController(AddressService addressService) {
        this.addressService = addressService;
    }

    // Add a new address
    @PostMapping
    public ResponseEntity<AddressResponse> addAddress(
            @Valid @RequestBody AddressRequest request,
            Authentication authentication) {

        AddressResponse response =
                addressService.addAddress(request, authentication);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Get all saved addresses
    @GetMapping
    public ResponseEntity<List<AddressResponse>> getMyAddresses(
            Authentication authentication) {

        return ResponseEntity.ok(
                addressService.getMyAddresses(authentication));
    }

    // Set an address as default
    @PatchMapping("/{addressId}/default")
    public ResponseEntity<AddressResponse> setDefaultAddress(
            @PathVariable Long addressId,
            Authentication authentication) {

        return ResponseEntity.ok(
                addressService.setDefaultAddress(addressId, authentication));
    }
   
 // Update an existing address
    @PutMapping("/{addressId}")
    public ResponseEntity<AddressResponse> updateAddress(
            @PathVariable Long addressId,
            @Valid @RequestBody AddressRequest request,
            Authentication authentication) {

        return ResponseEntity.ok(
                addressService.updateAddress(
                        addressId, request, authentication));
    }
   

 // Delete a saved address
 @DeleteMapping("/{addressId}")
 public ResponseEntity<Void> deleteAddress(
         @PathVariable Long addressId,
         Authentication authentication) {

     addressService.deleteAddress(addressId, authentication);

     return ResponseEntity.noContent().build();
 }

}