package com.anurag.taskmaster.service.impl;

import com.anurag.taskmaster.dto.request.CreateTaskRequest;
import com.anurag.taskmaster.dto.response.TaskResponse;
import com.anurag.taskmaster.entity.Project;
import com.anurag.taskmaster.entity.Task;
import com.anurag.taskmaster.entity.User;
import com.anurag.taskmaster.enums.TaskStatus;
import com.anurag.taskmaster.exception.ResourceNotFoundException;
import com.anurag.taskmaster.repository.ProjectRepository;
import com.anurag.taskmaster.repository.TaskRepository;
import com.anurag.taskmaster.repository.UserRepository;
import com.anurag.taskmaster.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class TaskServiceImpl implements TaskService {

    private final TaskRepository taskRepository;
    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;

    @Override
    public TaskResponse createTask(Long projectId, CreateTaskRequest request) {

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project", projectId));

        User assignee = null;
        if (request.getAssigneeId() != null) {
            assignee = userRepository.findById(request.getAssigneeId())
                    .orElseThrow(() -> new ResourceNotFoundException("User", request.getAssigneeId()));
        }

        Task task = Task.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .priority(request.getPriority())
                .dueDate(request.getDueDate())
                .assignee(assignee)
                .project(project)
                .status(TaskStatus.TODO)
                .build();

        Task saved = taskRepository.save(task);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public TaskResponse getTasksById(Long id) {
        Task task = taskRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Task", id));
        return toResponse(task);
    }

    @Override
    @Transactional(readOnly = true)
    public List<TaskResponse> getAllTasksByProject(Long ProjectId) {
        List<Task> tasks = taskRepository.findByProjectId(ProjectId);
        return tasks.stream().map(this::toResponse).toList();
    }

    @Override
    public TaskResponse updateStatus(Long taskId, TaskStatus status) {
        Task task = taskRepository.findById(taskId).orElseThrow(() -> new ResourceNotFoundException("Task", taskId));

        String currentUser = getCurrentUsername();
        if (task.getAssignee() == null ||
                !task.getAssignee().getUsername().equals(currentUser)) {
            throw new AccessDeniedException("You are not authorized to update this task");
        }

        task.setStatus(status);
        Task updatedTask = taskRepository.save(task);
        return toResponse(updatedTask);
    }

    @Override
    public TaskResponse assignTask(Long taskId, Long userId) {
        Task task = taskRepository.findById(taskId).orElseThrow(() -> new ResourceNotFoundException("Task", taskId));
        User assignee = userRepository.findById(userId). orElseThrow(() -> new ResourceNotFoundException("User", userId));
        task.setAssignee(assignee);
        Task updatedTask = taskRepository.save(task);
        return toResponse(updatedTask);
    }

    @Override
    public void deleteTask(Long taskId) {
        Task task = taskRepository.findById(taskId).orElseThrow(() -> new ResourceNotFoundException("Task", taskId));

        String currentUser = getCurrentUsername();
        if (task.getAssignee() == null ||
                !task.getAssignee().getUsername().equals(currentUser)) {
            throw new AccessDeniedException("You are not authorized to delete this task");
        }

        taskRepository.delete(task);
    }

    private TaskResponse toResponse(Task task){
        TaskResponse response = new TaskResponse();
        response.setId(task.getId());
        response.setTitle(task.getTitle());
        response.setDescription(task.getDescription());
        response.setStatus(task.getStatus());
        response.setPriority(task.getPriority());
        response.setDueDate(task.getDueDate());
        response.setProjectName(task.getProject().getName());
        response.setAssigneeUserName(task.getAssignee() != null ? task.getAssignee().getUsername() : null);
        return response;
    }

    private String getCurrentUsername() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }
}
