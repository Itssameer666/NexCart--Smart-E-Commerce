package com.web.ecom.controller;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.web.ecom.dto.UserProfileResponse;
import com.web.ecom.model.User;
import com.web.ecom.service.UserService;

@RestController
@RequestMapping("/api/admin/users")
@CrossOrigin(origins = "http://localhost:5173", allowCredentials = "true")
public class AdminUserController {

    private final UserService userService;

    public AdminUserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<List<UserProfileResponse>> getAllUsers() {
        List<UserProfileResponse> users = userService.getAllCustomers().stream()
                .map(u -> new UserProfileResponse(
                        u.getId(),
                        u.getName(),
                        u.getEmail(),
                        u.getContact(),
                        u.getRole()))
                .toList();
        return ResponseEntity.ok(users);
    }
}
