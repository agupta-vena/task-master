package com.anurag.taskmaster.dto.response;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ProjectResponse {

    private Long id;

    private String name;

    private String description;

    private LocalDateTime createdAt;

    private String ownerUserName;

}
