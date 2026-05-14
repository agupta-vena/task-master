# TaskMaster — Spring Boot Learning Roadmap

> **Rule**: Do one step at a time. Don't look ahead. Ask questions as they come. Share code when stuck.

---

## PHASE 1 — The Monolith
> Goal: A working REST API with Users, Projects, and Tasks. No auth yet.

### Setup
- [ ] **Step 1** — Generate project on start.spring.io (Spring Boot 3.5.14, Java 17, Maven)
  - Dependencies: Spring Web, Spring Data JPA, H2, Lombok, Validation, DevTools
- [ ] **Step 2** — Run the app once. See the Spring banner. No errors.
- [ ] **Step 3** — Add H2 config to `application.properties`

### Entities (Database Tables)
- [ ] **Step 4** — Create `User.java` entity
- [ ] **Step 5** — Create `Project.java` entity
- [ ] **Step 6** — Create `Task.java` entity
- [ ] **Step 7** — Run the app. Check `http://localhost:8080/h2-console` — you should see all 3 tables created automatically.

### Repositories (Database Access)
- [ ] **Step 8** — Create `UserRepository.java`
- [ ] **Step 9** — Create `ProjectRepository.java`
- [ ] **Step 10** — Create `TaskRepository.java`

### DTOs (What the API sends/receives)
- [ ] **Step 11** — Create `CreateTaskRequest.java` (request DTO)
- [ ] **Step 12** — Create `TaskResponse.java` (response DTO)
- [ ] **Step 13** — Repeat for Project (CreateProjectRequest + ProjectResponse)
- [ ] **Step 14** — Repeat for User (CreateUserRequest + UserResponse)

### Service Layer (Business Logic)
- [ ] **Step 15** — Create `TaskService.java` interface
- [ ] **Step 16** — Create `TaskServiceImpl.java` implementing TaskService
- [ ] **Step 17** — Repeat for `ProjectService` + `ProjectServiceImpl`
- [ ] **Step 18** — Repeat for `UserService` + `UserServiceImpl`

### Controllers (HTTP Endpoints)
- [ ] **Step 19** — Create `TaskController.java`
- [ ] **Step 20** — Create `ProjectController.java`
- [ ] **Step 21** — Create `UserController.java`

### Error Handling
- [ ] **Step 22** — Create `ResourceNotFoundException.java`
- [ ] **Step 23** — Create `GlobalExceptionHandler.java` with `@RestControllerAdvice`

### Test It
- [ ] **Step 24** — Test all endpoints with Postman or curl
  - Create a user → Create a project → Create a task → Assign task → Update status
- [ ] **Step 25** — Break things on purpose
  - Call GET /tasks/999 — see your custom error response
  - POST a task with empty title — see validation error

---

## PHASE 2 — Authentication (JWT + Spring Security)
> Goal: Lock down the API. Only logged-in users can access their own data.

- [ ] **Step 26** — Add Spring Security + JJWT dependencies to `pom.xml`
- [ ] **Step 27** — Create `SecurityConfig.java` — define which routes are public vs protected
- [ ] **Step 28** — Create `JwtUtil.java` — generate and validate JWT tokens
- [ ] **Step 29** — Create `JwtAuthFilter.java` — reads token from request header
- [ ] **Step 30** — Create `CustomUserDetailsService.java` — loads user from DB for Spring
- [ ] **Step 31** — Add `POST /auth/register` and `POST /auth/login` endpoints
- [ ] **Step 32** — Switch database from H2 to MySQL
- [ ] **Step 33** — Test: register → login → get token → use token in Postman header
- [ ] **Step 34** — Add `@PreAuthorize` — users can only edit their own tasks

---

## PHASE 3 — Microservices
> Goal: Split the monolith into 4 independent services.

- [ ] **Step 35** — Understand why we're splitting (read before doing)
- [ ] **Step 36** — Create `eureka-server` project (service registry)
- [ ] **Step 37** — Create `api-gateway` project (single entry point)
- [ ] **Step 38** — Split monolith into `user-service`
- [ ] **Step 39** — Split into `project-service`
- [ ] **Step 40** — Split into `task-service`
- [ ] **Step 41** — Add `@FeignClient` in task-service to call user-service
- [ ] **Step 42** — Create `docker-compose.yml` — spin up everything with one command
- [ ] **Step 43** — Test the full flow through the gateway

---

## PHASE 4 — Kafka (Event-Driven)
> Goal: Services communicate via events, not direct calls.

- [ ] **Step 44** — Add Kafka to docker-compose
- [ ] **Step 45** — Add `spring-kafka` dependency to task-service and notification-service
- [ ] **Step 46** — Create `notification-service` project
- [ ] **Step 47** — Publish `TaskAssignedEvent` from task-service when a task is assigned
- [ ] **Step 48** — Consume the event in notification-service
- [ ] **Step 49** — Test: assign a task → notification-service logs it (later: sends email)

---

## Concepts You'll Have Learned by the End

| Concept | Phase |
|---|---|
| `@Entity`, `@Id`, `@OneToMany`, `@ManyToOne` | 1 |
| `@Repository`, JpaRepository, derived queries | 1 |
| `@Service`, `@Transactional`, Service/Impl pattern | 1 |
| `@RestController`, `@RequestMapping`, DTOs | 1 |
| `@Bean`, `@Configuration`, `@ConfigurationProperties` | 1 |
| `@ControllerAdvice`, global exception handling | 1 |
| Spring Security, JWT, `SecurityFilterChain` | 2 |
| `OncePerRequestFilter`, `UserDetailsService` | 2 |
| `@PreAuthorize`, roles and authorities | 2 |
| Eureka, API Gateway, `@FeignClient` | 3 |
| Docker, docker-compose, multi-service setup | 3 |
| Kafka, `@KafkaListener`, `KafkaTemplate` | 4 |
| Event-driven architecture, async decoupling | 4 |

---

> Currently on: **Phase 1 — Step 3** (application.properties)
