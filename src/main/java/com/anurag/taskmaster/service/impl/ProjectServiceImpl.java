package com.anurag.taskmaster.service.impl;

import com.anurag.taskmaster.dto.request.CreateProjectRequest;
import com.anurag.taskmaster.dto.response.ProjectResponse;
import com.anurag.taskmaster.entity.Project;
import com.anurag.taskmaster.exception.ResourceNotFoundException;
import com.anurag.taskmaster.repository.ProjectRepository;
import com.anurag.taskmaster.repository.UserRepository;
import com.anurag.taskmaster.service.ProjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class ProjectServiceImpl implements ProjectService {

    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;

    @Override
    public ProjectResponse createProject(CreateProjectRequest request) {
        Project project = Project.builder()
                .name(request.getName())
                .description(request.getDescription())
                .owner(userRepository.findById(request.getOwnerId()).orElseThrow(() -> new ResourceNotFoundException("Owner", request.getOwnerId())))
                .build();
        Project saved = projectRepository.save(project);
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectResponse getProjectById(Long id) {
        Project project = projectRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Project", id));
        return toResponse(project);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectResponse> getAllProjectsByOwner(Long ownerId) {
        return projectRepository.findByOwnerId(ownerId)
                .stream().map(this::toResponse).toList();
    }

    @Override
    public void deleteProject(Long projectId) {
        Project project = projectRepository.findById(projectId).orElseThrow(() -> new ResourceNotFoundException("Project", projectId));
        projectRepository.delete(project);
    }

    private ProjectResponse toResponse(Project project){
        ProjectResponse response = new ProjectResponse();
        response.setId(project.getId());
        response.setName(project.getName());
        response.setDescription(project.getDescription());
        response.setOwnerUserName(project.getOwner().getUsername());
        response.setCreatedAt(project.getCreatedAt());
        return response;
    }
}
