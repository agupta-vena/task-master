package com.anurag.taskmaster.dto.request;

import com.anurag.taskmaster.enums.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.time.LocalDate;

@Data
public class CreateTaskRequest {

    @NotBlank(message = "Title is required")
    private String title;

    private String description;

    private TaskPriority priority;

    private LocalDate dueDate;

    private Long assigneeId;
}
