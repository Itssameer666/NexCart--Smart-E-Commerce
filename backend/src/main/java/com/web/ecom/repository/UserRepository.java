package com.web.ecom.repository;


import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.web.ecom.model.User;

public interface UserRepository extends JpaRepository<User, Long> {
	
	boolean existsByEmail(String email);
	Optional<User> findByEmail(String email);
	Optional<User> findByEmailIgnoreCase(String email);
	boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

}
