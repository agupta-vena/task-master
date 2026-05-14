package com.anurag.taskmaster.service;

import com.anurag.taskmaster.dto.request.CreateUserRequest;
import com.anurag.taskmaster.dto.response.UserResponse;

import java.util.List;

public interface UserService {
    UserResponse createUser(CreateUserRequest request);
    UserResponse getUserById(Long id);
    List<UserResponse> getAllUsers();
}
