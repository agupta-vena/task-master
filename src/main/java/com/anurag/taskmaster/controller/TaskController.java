package com.anurag.taskmaster.controller;

import com.anurag.taskmaster.dto.request.CreateTaskRequest;
import com.anurag.taskmaster.dto.response.TaskResponse;
import com.anurag.taskmaster.enums.TaskStatus;
import com.anurag.taskmaster.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    @GetMapping("/projects/{projectId}/tasks")
    public ResponseEntity<List<TaskResponse>> getTasksByProjectId(@PathVariable Long projectId){
        return ResponseEntity.ok(taskService.getAllTasksByProject(projectId));
    }

    @PostMapping("/projects/{projectId}/tasks")
    public ResponseEntity<TaskResponse> createTask(@PathVariable Long projectId, @RequestBody CreateTaskRequest request){
        return ResponseEntity.ok(taskService.createTask(projectId, request));
    }

    @GetMapping("/tasks/{id}")
    public ResponseEntity<TaskResponse> getTaskById(@PathVariable Long id){
        return ResponseEntity.ok(taskService.getTasksById(id));
    }

    @PatchMapping("/tasks/{taskId}/status")
    public ResponseEntity<TaskResponse> updateTaskStatus(@PathVariable Long taskId, @RequestParam TaskStatus status){
        return ResponseEntity.ok(taskService.updateStatus(taskId, status));
    }

    @PatchMapping("/tasks/{taskId}/assign/{userId}")
    public ResponseEntity<TaskResponse> assignTask(@PathVariable Long taskId, @PathVariable Long userId){
        return ResponseEntity.ok(taskService.assignTask(taskId, userId));
    }

    @DeleteMapping("/tasks/{taskId}")
    public ResponseEntity<Void> deleteTask(@PathVariable Long taskId){
        taskService.deleteTask(taskId);
        return ResponseEntity.noContent().build();
    }
}
