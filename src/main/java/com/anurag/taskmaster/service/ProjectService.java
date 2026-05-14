package com.anurag.taskmaster.service;

import com.anurag.taskmaster.dto.request.CreateProjectRequest;
import com.anurag.taskmaster.dto.response.ProjectResponse;

import java.util.List;

public interface ProjectService {
    ProjectResponse createProject(CreateProjectRequest request);
    ProjectResponse getProjectById(Long id);
    List<ProjectResponse> getAllProjectsByOwner(Long OwnerId);
    void deleteProject(Long projectId);
}
