package com.web.ecom.service;

import java.util.List;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.web.ecom.dto.AddressRequest;
import com.web.ecom.dto.AddressResponse;
import com.web.ecom.model.Address;
import com.web.ecom.model.User;
import com.web.ecom.repository.AddressRepository;
import com.web.ecom.repository.UserRepository;

@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;

    public AddressService(AddressRepository addressRepository,
                          UserRepository userRepository) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
    }

    // Add a new address
    @Transactional
    public AddressResponse addAddress(AddressRequest request,
                                      Authentication authentication) {

        User user = getLoggedInUser(authentication);

        Address address = new Address();
        copyRequestToAddress(request, address);
        address.setUser(user);

        // First saved address becomes the default address
        boolean hasDefault = addressRepository
                .findByUser_IdAndDefaultAddressTrue(user.getId())
                .isPresent();

        address.setDefaultAddress(!hasDefault);

        Address savedAddress = addressRepository.save(address);

        return buildAddressResponse(savedAddress);
    }

    // Get all addresses of logged-in customer
    @Transactional(readOnly = true)
    public List<AddressResponse> getMyAddresses(Authentication authentication) {

        User user = getLoggedInUser(authentication);

        return addressRepository
                .findByUser_IdOrderByDefaultAddressDescIdDesc(user.getId())
                .stream()
                .map(this::buildAddressResponse)
                .collect(Collectors.toList());
    }

    // Set selected address as default
    @Transactional
    public AddressResponse setDefaultAddress(Long addressId,
                                             Authentication authentication) {

        User user = getLoggedInUser(authentication);

        Address selectedAddress = addressRepository
                .findByIdAndUser_Id(addressId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Address not found"));

        List<Address> addresses = addressRepository
                .findByUser_IdOrderByDefaultAddressDescIdDesc(user.getId());

        for (Address address : addresses) {
            address.setDefaultAddress(false);
        }

        selectedAddress.setDefaultAddress(true);

        addressRepository.saveAll(addresses);

        return buildAddressResponse(selectedAddress);
    }

    // Find logged-in customer
    private User getLoggedInUser(Authentication authentication) {

        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"));
    }

    // Copy request data into Address entity
    private void copyRequestToAddress(AddressRequest request, Address address) {

        address.setFullName(request.getFullName());
        address.setPhone(request.getPhone());
        address.setAddressLine(request.getAddressLine());
        address.setCity(request.getCity());
        address.setState(request.getState());
        address.setPincode(request.getPincode());
        address.setAddressType(request.getAddressType());
    }

    // Convert Address entity into response DTO
    private AddressResponse buildAddressResponse(Address address) {

        AddressResponse response = new AddressResponse();

        response.setAddressId(address.getId());
        response.setFullName(address.getFullName());
        response.setPhone(address.getPhone());
        response.setAddressLine(address.getAddressLine());
        response.setCity(address.getCity());
        response.setState(address.getState());
        response.setPincode(address.getPincode());
        response.setAddressType(address.getAddressType());
        response.setDefaultAddress(address.isDefaultAddress());

        return response;
    }
   
 // Update an existing address
    @Transactional
    public AddressResponse updateAddress(Long addressId,
                                         AddressRequest request,
                                         Authentication authentication) {

        User user = getLoggedInUser(authentication);

        Address address = addressRepository
                .findByIdAndUser_Id(addressId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Address not found"));

        copyRequestToAddress(request, address);

        Address updatedAddress = addressRepository.save(address);

        return buildAddressResponse(updatedAddress);
    }
   

 // Delete a saved address

@Transactional
public void deleteAddress(Long addressId,
                          Authentication authentication) {

    User user = getLoggedInUser(authentication);

    Address address = addressRepository
            .findByIdAndUser_Id(addressId, user.getId())
            .orElseThrow(() -> new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Address not found"));

    boolean wasDefault = address.isDefaultAddress();

    addressRepository.delete(address);
    addressRepository.flush();

    if (wasDefault) {

        List<Address> remainingAddresses = addressRepository
                .findByUser_IdOrderByDefaultAddressDescIdDesc(user.getId());

        if (!remainingAddresses.isEmpty()) {
            Address newDefault = remainingAddresses.get(0);
            newDefault.setDefaultAddress(true);
            addressRepository.save(newDefault);
        }
    }
}

}