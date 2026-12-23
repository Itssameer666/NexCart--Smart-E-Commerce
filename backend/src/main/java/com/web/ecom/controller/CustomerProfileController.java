package com.web.ecom.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import com.web.ecom.dto.UserProfileResponse;
import com.web.ecom.dto.UserProfileUpdateRequest;
import com.web.ecom.model.User;
import com.web.ecom.service.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

@RestController
@RequestMapping({"/api/customer/profile", "/api/admin/profile"})
@CrossOrigin(origins = "http://localhost:5173", allowCredentials = "true")
public class CustomerProfileController {
    private final UserService userService;
    private final UserDetailsService userDetailsService;

    public CustomerProfileController(UserService userService, UserDetailsService userDetailsService) {
        this.userService = userService;
        this.userDetailsService = userDetailsService;
    }

    @GetMapping
    public ResponseEntity<?> getProfile(
            @RequestParam(value = "email", required = false) String emailParam,
            Authentication authentication) {
        String email = authentication != null ? authentication.getName() : emailParam;
        if (email == null || email.isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("User email is required.");
        }
        try {
            User user = userService.getProfileByEmail(email);
            return ResponseEntity.ok(toResponse(user));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ex.getMessage());
        }
    }

    @PutMapping
    public ResponseEntity<?> updateProfile(
            @RequestParam(value = "currentEmail", required = false) String currentEmailParam,
            @Valid @RequestBody UserProfileUpdateRequest request,
            Authentication authentication,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String email = authentication != null ? authentication.getName() : currentEmailParam;
        if (email == null || email.isBlank()) {
            email = request.getEmail();
        }
        try {
            User user = userService.updateProfile(email, request);
            if (authentication != null) {
                refreshSessionAuthentication(user.getEmail(), authentication, httpRequest, httpResponse);
            }
            return ResponseEntity.ok(toResponse(user));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ex.getMessage());
        }
    }

    private void refreshSessionAuthentication(
            String email,
            Authentication currentAuthentication,
            HttpServletRequest request,
            HttpServletResponse response) {
        try {
            UserDetails updatedUser = userDetailsService.loadUserByUsername(email);
            Authentication updatedAuthentication = new UsernamePasswordAuthenticationToken(
                    updatedUser,
                    null,
                    currentAuthentication.getAuthorities());
            SecurityContext context = SecurityContextHolder.createEmptyContext();
            context.setAuthentication(updatedAuthentication);
            SecurityContextHolder.setContext(context);
            new HttpSessionSecurityContextRepository().saveContext(context, request, response);
        } catch (Exception ignored) {
        }
    }

    private UserProfileResponse toResponse(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getContact(),
                user.getRole());
    }
}
