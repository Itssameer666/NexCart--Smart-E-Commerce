package com.web.ecom.config;

import java.util.Locale;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.web.ecom.model.User;
import com.web.ecom.repository.UserRepository;

@Component
public class AdminAccountInitializer implements CommandLineRunner{
	private UserRepository userRepository;
	private PasswordEncoder passwordEncoder;
	
	public AdminAccountInitializer(UserRepository userRepository,PasswordEncoder passwordEncoder) {
		this.userRepository=userRepository;
		this.passwordEncoder=passwordEncoder;
	}
	
	@Value("${ADMIN_EMAIL:}")
	private String adminEmail;
	@Value("${ADMIN_PASSWORD:}")
	private String adminPassword;
	@Override
	public void run(String...strings) {
		if(adminEmail==null || adminEmail.isBlank() || adminPassword==null || adminPassword.isBlank()) {
			System.out.println("Admin account is not initalize: Please set ADMIN_EMAIL and ADMIN_PASSWORD ");
		    return ;
		}
		String email=adminEmail.trim().toLowerCase(Locale.ROOT);
		
		var exisitinguser=userRepository.findByEmail(email);
		if(exisitinguser.isPresent()) {
			if(!"ADMIN".equals(exisitinguser.get().getRole())) {
				System.out.println("Email already exists. but it non-admin");
				return;
			}
			System.out.println("Admin account already exists");
			return;
		}
        User user=new User();
		
		user.setName("Admin");
		user.setEmail(email);
		user.setPassword(passwordEncoder.encode(adminPassword));
		user.setContact("9161327064");
		user.setAddress("Lucknow");
		user.setRole("ADMIN");
		userRepository.save(user);
		System.out.print("Amin account created Successfully");
		
	}
	
}
