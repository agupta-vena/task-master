package com.anurag.taskmaster.controller;

import com.anurag.taskmaster.dto.request.CreateUserRequest;
import com.anurag.taskmaster.dto.request.LoginRequest;
import com.anurag.taskmaster.dto.response.AuthResponse;
import com.anurag.taskmaster.dto.response.UserResponse;
import com.anurag.taskmaster.security.JwtUtil;
import com.anurag.taskmaster.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final JwtUtil jwtUtil;
    private final UserService userService;
    private final BCryptPasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;

    @PostMapping("/register")
    public ResponseEntity<UserResponse> registerUser(@RequestBody CreateUserRequest request){
        request.setPassword(passwordEncoder.encode(request.getPassword()));
        return ResponseEntity.status(201).body(userService.createUser(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> loginUser(@RequestBody LoginRequest request){
        authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword()));

        AuthResponse response = new AuthResponse();
        response.setToken(jwtUtil.generateToken(request.getUsername()));
        response.setUsername(request.getUsername());
        return ResponseEntity.ok(response);
    }
}
