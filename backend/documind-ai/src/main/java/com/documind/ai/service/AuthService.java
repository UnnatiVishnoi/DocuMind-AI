package com.documind.ai.service;

import com.documind.ai.dto.AuthRequest;
import com.documind.ai.dto.AuthResponse;
import com.documind.ai.entity.AuthToken;
import com.documind.ai.entity.User;
import com.documind.ai.repository.AuthTokenRepository;
import com.documind.ai.repository.UserRepository;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Locale;

// BCrypt password hashing + opaque, revocable bearer tokens.
// Tokens are stored hashed-by-lookup? They are random 256-bit values (unguessable) stored verbatim
// so they can be revoked on logout; never logged or returned except once at signup/login.

@Service
public class AuthService {

    private static final Duration TOKEN_TTL = Duration.ofDays(7);
    private static final SecureRandom RANDOM = new SecureRandom();
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private final UserRepository userRepository;
    private final AuthTokenRepository tokenRepository;

    public AuthService(UserRepository userRepository, AuthTokenRepository tokenRepository) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
    }

    public AuthResponse register(AuthRequest request) {
        if (request == null || request.getEmail() == null || request.getEmail().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email and password are required");
        }
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already exists");
        }
        User user = new User();
        user.setName(request.getName() == null || request.getName().isBlank() ? email : request.getName().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user = userRepository.save(user);
        return issueToken(user);
    }

    public AuthResponse login(AuthRequest request) {
        if (request == null || request.getEmail() == null || request.getPassword() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email and password are required");
        }
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        return issueToken(user);
    }

    @Transactional
    public User authenticate(String authorizationHeader) {
        String raw = extractBearer(authorizationHeader);
        AuthToken token = tokenRepository.findByToken(raw)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required"));
        if (token.getExpiresAt().isBefore(LocalDateTime.now())) {
            tokenRepository.delete(token);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired");
        }
        return token.getUser();
    }

    @Transactional
    public void logout(String authorizationHeader) {
        tokenRepository.deleteByToken(extractBearer(authorizationHeader));
    }

    private String extractBearer(String header) {
        if (header == null || !header.startsWith("Bearer ")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        String token = header.substring(7).trim();
        if (token.isEmpty() || token.length() > 128) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid session token");
        }
        return token;
    }

    private AuthResponse issueToken(User user) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        AuthToken session = new AuthToken();
        session.setToken(token);
        session.setUser(user);
        session.setExpiresAt(LocalDateTime.now().plus(TOKEN_TTL));
        tokenRepository.save(session);
        return new AuthResponse(token, user.getId(), user.getName(), user.getEmail());
    }

    public static String bearerHeader(String token) {
        return HttpHeaders.AUTHORIZATION + ": Bearer " + token;
    }
}
