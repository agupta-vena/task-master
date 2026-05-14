package com.anurag.taskmaster.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateProjectRequest {

    @NotBlank(message = "Name is required")
    private String name;

    private String description;

    private Long ownerId;

}
