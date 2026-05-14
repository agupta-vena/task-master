package com.anurag.taskmaster.dto.response;

import com.anurag.taskmaster.enums.TaskPriority;
import com.anurag.taskmaster.enums.TaskStatus;
import lombok.Data;

import java.time.LocalDate;

@Data
public class TaskResponse {

    private Long id;

    private String title;

    private String description;

    private TaskStatus status;

    private TaskPriority priority;

    private LocalDate dueDate;

    private String projectName;

    private String assigneeUserName;

}
