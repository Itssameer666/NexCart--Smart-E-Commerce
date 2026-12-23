package com.web.ecom.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.Address;

public interface AddressRepository extends JpaRepository<Address, Long>{
	
	// Get all addresses of a customer
	List<Address> findByUser_IdOrderByDefaultAddressDescIdDesc(Long userId);

	// Find a specific address belonging to a customer
	Optional<Address> findByIdAndUser_Id(Long id, Long userId);

	// Find the default address of a customer
	Optional<Address> findByUser_IdAndDefaultAddressTrue(Long userId);
}
