package com.web.ecom.service;

import com.web.ecom.dto.CustomerResponse;
import com.web.ecom.dto.RegisterRequest;
import com.web.ecom.dto.UserProfileUpdateRequest;
import com.web.ecom.model.User;
import com.web.ecom.repository.UserRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder, EmailService emailService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    @Transactional
    public User registerUser(RegisterRequest request) {

        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User();

        user.setName(request.getName().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setContact(request.getContact());
        user.setAddress(request.getAddress());

        // Customers cannot choose their own role.
        user.setRole("CUSTOMER");

        // Save customer in database
        User savedUser = userRepository.save(user);

        // Prepare welcome email
        String subject = "Welcome to ShopEase!";

        String message = """
                <html>
                <body style="font-family: Arial, sans-serif;">
                    <h2>Welcome to ShopEase!</h2>

                    <p>Dear %s,</p>

                    <p>
                        Thank you for registering with ShopEase.
                        Your customer account has been created successfully.
                    </p>

                    <p>
                        You can now explore our products and enjoy
                        a convenient shopping experience.
                    </p>

                    <p>Thank you for choosing ShopEase!</p>

                    <br>
                    <p>Regards,<br>
                    <b>ShopEase Team</b></p>
                </body>
                </html>
                """.formatted(escapeHtml(savedUser.getName()));

        // Send welcome email
        boolean emailSent = emailService.sendHtmlEmail(savedUser.getEmail(), subject, message);

        if (!emailSent) {
            System.out.println("Welcome email could not be sent to: " + savedUser.getEmail());
        }

        return savedUser;
    }

    private String escapeHtml(String value) {
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    public List<CustomerResponse> getAllCustomers() {

        return userRepository.findAll().stream().filter(user -> "CUSTOMER".equalsIgnoreCase(user.getRole()))
                .map(user -> {
                    CustomerResponse response = new CustomerResponse();

                    response.setId(user.getId());
                    response.setName(user.getName());
                    response.setEmail(user.getEmail());
                    response.setContact(user.getContact());
                    response.setAddress(user.getAddress());

                    return response;
                }).toList();
    }

    public User getUserById(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new RuntimeException("User not found"));
    }
    
    @Transactional
	public User getProfileByEmail(String email) {
		return userRepository.findByEmailIgnoreCase(email.trim())
				.orElseThrow(() -> new IllegalArgumentException("Profile not found."));
	}

	@Transactional
	public User updateProfile(String currentEmail, UserProfileUpdateRequest request) {
		User user = getProfileByEmail(currentEmail);
		String updatedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);

		if (!user.getEmail().equalsIgnoreCase(updatedEmail)
				&& userRepository.existsByEmailIgnoreCaseAndIdNot(updatedEmail, user.getId())) {
			throw new IllegalArgumentException("Email is already in use.");
		}

		user.setName(request.getName().trim());
		user.setEmail(updatedEmail);
		user.setContact(request.getPhone() == null ? null : request.getPhone().trim());
		if (request.getPassword() != null && !request.getPassword().trim().isEmpty()) {
			user.setPassword(passwordEncoder.encode(request.getPassword().trim()));
		}
		return userRepository.save(user);
	}
}
