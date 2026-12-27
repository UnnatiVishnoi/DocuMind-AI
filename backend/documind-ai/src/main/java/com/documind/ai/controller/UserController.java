package com.documind.ai.controller;

import com.documind.ai.dto.AuthRequest;
import com.documind.ai.dto.AuthResponse;
import com.documind.ai.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

// Registration, login (BCrypt), opaque bearer session tokens and logout.

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "${documind.allowed-origins:http://localhost:5173,http://localhost:3000}")
public class UserController {

    private final AuthService authService;

    public UserController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/signup")
    public AuthResponse register(@RequestBody AuthRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@RequestBody AuthRequest request) {
        return authService.login(request);
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(HttpServletRequest request) {
        authService.logout(request.getHeader("Authorization"));
        return Map.of("loggedOut", true);
    }
}
