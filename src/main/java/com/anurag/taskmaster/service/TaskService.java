package com.anurag.taskmaster.service;

import com.anurag.taskmaster.dto.request.CreateTaskRequest;
import com.anurag.taskmaster.dto.response.TaskResponse;
import com.anurag.taskmaster.enums.TaskStatus;

import java.util.List;

public interface TaskService {
    TaskResponse createTask(Long projectId, CreateTaskRequest request);
    TaskResponse getTasksById(Long id);
    List<TaskResponse> getAllTasksByProject(Long ProjectId);
    TaskResponse updateStatus(Long taskId, TaskStatus status);
    TaskResponse assignTask(Long taskId, Long userId);
    void deleteTask(Long taskId);
}
