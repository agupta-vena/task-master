# TaskMaster — Phase 1 Study Notes
> Spring Boot Monolith · Entities · Repositories · Services · Controllers · DTOs · Exception Handling

---

## 1. What We Built

A fully working Task Management REST API with three core entities: Users, Projects, and Tasks. Every concept was built from scratch, step by step.

| Layer | What It Does |
|---|---|
| Entity | Maps Java classes to database tables using JPA/Hibernate |
| Repository | Handles all database access — no SQL written manually |
| DTO | Controls what data enters and leaves the API |
| Service Interface | Defines the contract — WHAT the service does |
| ServiceImpl | Implements the contract — HOW it does it |
| Controller | Handles HTTP requests and maps them to service calls |
| Exception Handler | Catches errors globally and returns clean JSON responses |

---

## 2. Project Structure

```
com.anurag.taskmaster/
  entity/          ← @Entity classes — map to DB tables
  repository/      ← JpaRepository interfaces — DB access
  dto/
    request/       ← What the API receives (CreateTaskRequest)
    response/      ← What the API returns (TaskResponse)
  service/         ← Interfaces (contracts)
    impl/          ← Implementations (business logic)
  controller/      ← HTTP endpoints
  exception/       ← Custom exceptions + global handler
  enums/           ← TaskStatus, TaskPriority, UserRole
```

---

## 3. Entities & JPA Relationships

### 3.1 Key Annotations

| Annotation | What It Does |
|---|---|
| `@Entity` | Tells JPA this class maps to a database table |
| `@Table(name)` | Customises the table name. "user" is reserved in SQL — use "users" |
| `@Id` | Marks the primary key field |
| `@GeneratedValue` | Auto-increments the ID — requires Long, not long (primitive) |
| `@Column` | Customises the column — nullable, unique, length, updatable |
| `@Enumerated(STRING)` | Stores "TODO" in DB instead of 0/1 — always use STRING |
| `@ManyToOne` | Many tasks/projects belong to one user |
| `@OneToMany` | One project has many tasks |
| `@JoinColumn` | Defines the foreign key column name in the DB |

### 3.2 Why Long, not long?

**Q: Why do we use Long (wrapper) instead of long (primitive) for IDs?**

Long can be null — which correctly represents "not saved to DB yet". A primitive long defaults to 0, which looks like a valid ID and causes bugs. Use wrapper types (Long, Integer, Boolean) in entities and DTOs. Use primitives only in local calculations.

### 3.3 @Builder + Lombok — The Conflict

**The Problem:**
When you write `private UserRole role = UserRole.USER` in an entity, you expect it to default to USER. But when using `@Builder`, Lombok generates a builder that bypasses field initializers. So the default never runs and the field is null.

**Fix Option 1 — `@Builder.Default` on the entity field:**
```java
@Builder.Default
@Enumerated(EnumType.STRING)
private UserRole role = UserRole.USER;
```
This tells Lombok's builder to use the default value when none is provided.

**Fix Option 2 — Set it explicitly in the ServiceImpl (preferred):**
```java
User user = User.builder()
    .username(request.getUserName())
    .role(UserRole.USER)  // set explicitly here
    .build();
```
The service controls defaults, not the entity. Cleaner separation of concerns.

We used Option 2 in TaskMaster. Same fix was applied for `TaskStatus.TODO` in `TaskServiceImpl`.

---

## 4. The Relationship That Confused Us

### 4.1 Why is List\<Task\> not a column in the projects table?

**The Rule:** In a `@OneToMany` / `@ManyToOne` relationship, the foreign key column ALWAYS lives on the "Many" side. Tasks belong to a project — so `PROJECT_ID` column lives in the `TASKS` table, not the `PROJECTS` table.

**What the actual database tables look like:**
```
PROJECTS table          TASKS table
──────────────          ─────────────────────
id                      id
name                    title
description             status
created_at              priority
owner_id                due_date
                        created_at
                        project_id   ← foreign key → projects.id
                        assignee_id  ← foreign key → users.id
```

`List<Task>` in `Project.java` is a virtual Java field — it does NOT create a column:
- It tells JPA: when I load a Project, fetch all Tasks where `project_id` matches
- `mappedBy = "project"` means: the join column lives on the Task side, not here
- It only exists in Java — never appears in the database schema

### 4.2 Why @JoinColumn?

**Q: What does `@JoinColumn(name = "project_id")` actually do?**

When you have `@ManyToOne`, JPA needs to store the relationship as a foreign key column in the database. Without `@JoinColumn`, JPA still creates the column but names it whatever it wants. With `@JoinColumn(name = "project_id")`, you explicitly name that column. It gives you control over the DB schema.

### 4.3 The Full Relationship in Code

```java
// Project.java — the "one" side
@OneToMany(mappedBy = "project", cascade = CascadeType.ALL)
private List<Task> tasks;   // virtual — no DB column

// Task.java — the "many" side — foreign key lives HERE
@ManyToOne
@JoinColumn(name = "project_id", nullable = false)
private Project project;    // PROJECT_ID column in tasks table
```

---

## 5. Theory Questions

### What is a Spring Bean?
A Bean is a Java object managed by Spring's IoC (Inversion of Control) container. Instead of you creating objects with `new`, Spring creates them, manages their lifecycle, and injects them where needed. Every `@Service`, `@Repository`, `@RestController`, and `@Bean` method creates a bean.

### Why the Service Interface + Impl Pattern?
**Q: Why do we write TaskService (interface) AND TaskServiceImpl (class)?**

Three reasons:
1. **Testability** — in unit tests you can swap the real impl with a mock without changing the controller
2. **Flexibility** — tomorrow you can write CachedTaskServiceImpl and the controller never changes
3. **Spring Proxy Magic** — `@Transactional`, `@Cacheable` work by wrapping your bean in a proxy, and proxies work cleanly on interfaces

### Constructor Injection vs @Autowired vs @RequiredArgsConstructor
**Q: Why use `@RequiredArgsConstructor` instead of `@Autowired`?**

`@RequiredArgsConstructor` IS constructor injection — Lombok just generates the constructor for you. `@Autowired` (field injection) is worse because:
- Fields can't be `final` (could be changed accidentally)
- Hard to test (can't inject mocks via constructor)
- Hides what the class depends on

With `@RequiredArgsConstructor` all dependencies are `final` and explicit.

```java
// What @RequiredArgsConstructor generates for you:
public TaskServiceImpl(TaskRepository taskRepository,
                       ProjectRepository projectRepository,
                       UserRepository userRepository) {
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.userRepository = userRepository;
}
```

### @Transactional
**Q: Why `@Transactional` at class level and `@Transactional(readOnly=true)` on GET methods?**

Class-level `@Transactional` wraps every method in a transaction — if anything fails, everything rolls back. `readOnly=true` on GET methods tells Spring this method only reads data, so it skips dirty checking (Hibernate won't scan entities for changes). This is a performance optimization.

> **Important:** Always import `org.springframework.transaction.annotation.Transactional` — NOT `jakarta.transaction.Transactional`. The Jakarta one doesn't have `readOnly`.

### Why DTOs?
**Q: What happens if we return the Project entity directly?**

Two problems:
1. **Infinite recursion** — Task has a Project, Project has List\<Task\>, each Task has a Project... Jackson serializes this forever and throws `StackOverflowError`
2. **You expose everything** — including passwords, internal IDs, and sensitive fields

DTOs let you control exactly what the API sends and receives.

### Infinite Recursion
**Q: What is the circular reference problem and what annotations fix it?**

- `@JsonIgnore` — ignores the field completely during serialization
- `@JsonManagedReference` + `@JsonBackReference` — tell Jackson which side to serialize and which to skip

However in a properly structured app with DTOs, you should NEVER need these — DTOs break the cycle naturally.

### REST URL Conventions
**Q: Why POST /api/users instead of POST /api/users/create?**

In REST, URLs are nouns and HTTP methods are verbs. The method already communicates the action:
- `POST` = create
- `GET` = read
- `PATCH` = update
- `DELETE` = delete

Adding `/create` to the URL is redundant.

### ResponseEntity
**Q: When do we use ResponseEntity?**

| Method | Status |
|---|---|
| `@PostMapping` | `201 Created` — `ResponseEntity.status(HttpStatus.CREATED).body(...)` |
| `@DeleteMapping` | `204 No Content` — `ResponseEntity.noContent().build()` |
| `@GetMapping` / `@PatchMapping` | `200 OK` — `ResponseEntity.ok(...)` |

### H2 vs MySQL
**Q: What is H2 and why use it now?**

H2 is an in-memory database written in Java. It lives in RAM while the app runs — no installation needed. When you restart the app, all data is gone. We use it in Phase 1 because there's zero setup. In Phase 2 we switch to MySQL with one line change in `application.properties`.

`spring.jpa.hibernate.ddl-auto=create-drop` means Spring auto-creates tables from `@Entity` classes on startup and drops them on shutdown.

---

## 6. The Full Request Flow

```
HTTP Request (POST /api/projects/1/tasks)
       ↓
TaskController
  - Receives HTTP, validates @RequestBody with @Valid
  - Calls taskService.createTask(projectId, request)
       ↓
TaskService (interface — just a contract)
       ↓  Spring injects TaskServiceImpl
TaskServiceImpl (@Service, @Transactional)
  - Business logic — fetch project, fetch assignee
  - Build Task entity using Task.builder()
  - Call taskRepository.save(task)
  - Convert Task entity → TaskResponse DTO
       ↓
TaskRepository (@Repository)
  - Hibernate generates SQL: INSERT INTO tasks (...)
       ↓
Database (H2 / MySQL)
       ↑  returns saved Task with generated ID
TaskServiceImpl → toResponse(saved) → TaskResponse
       ↑
TaskController → ResponseEntity.status(201).body(taskResponse)
       ↑
JSON response to client
```

> **Key Rule:** The entity (Task) NEVER leaves the service layer. The service converts it to a DTO before returning to the controller.

---

## 7. What's Next — Phase 2

- Add Spring Security + JJWT dependencies
- `POST /auth/register` — creates user, hashes password with BCrypt
- `POST /auth/login` — validates credentials, returns JWT token
- All other endpoints require a valid JWT in the Authorization header
- Users can only modify their own tasks (`@PreAuthorize`)
- Switch from H2 to MySQL — data persists across restarts
