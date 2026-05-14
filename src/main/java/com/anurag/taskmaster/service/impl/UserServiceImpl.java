package com.anurag.taskmaster.service.impl;

import com.anurag.taskmaster.dto.request.CreateUserRequest;
import com.anurag.taskmaster.dto.response.UserResponse;
import com.anurag.taskmaster.entity.User;
import com.anurag.taskmaster.enums.UserRole;
import com.anurag.taskmaster.exception.ResourceNotFoundException;
import com.anurag.taskmaster.repository.UserRepository;
import com.anurag.taskmaster.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;

    @Override
    public UserResponse createUser(CreateUserRequest request) {
        User user = User.builder()
                .username(request.getUserName())
                .email(request.getEmail())
                .password(request.getPassword())
                .role(UserRole.USER)
                .build();
        User saved = userRepository.save(user);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public UserResponse getUserById(Long id) {
        User user = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
        return toResponse(user);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserResponse> getAllUsers() {
        List<User> users = userRepository.findAll();
        return users.stream().map(this::toResponse).toList();
    }

    private UserResponse toResponse(User user){
        UserResponse response = new UserResponse();
        response.setId(user.getId());
        response.setUserName(user.getUsername());
        response.setEmail(user.getEmail());
        response.setRole(user.getRole());
        return response;
    }
}
