package com.anurag.taskmaster.dto.response;

import com.anurag.taskmaster.enums.UserRole;
import lombok.Data;

@Data
public class UserResponse {

    private Long id;

    private String userName;

    private String email;

    private UserRole role;

}
