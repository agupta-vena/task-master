import { useState } from "react";

const phases = [
  {
    id: 1,
    tag: "Phase 1",
    title: "TaskMaster Monolith",
    subtitle: "Start here. Build the core.",
    duration: "Week 1–2",
    color: "#22d3ee",
    glow: "#22d3ee40",
    status: "START HERE",
    techBadges: ["Spring Boot", "Spring Data JPA", "H2/MySQL", "Lombok", "Maven"],
    description: "A Task & Project Management app — like a mini Jira or Trello. Simple enough to build in days, complex enough to teach you every core Spring concept in context.",
    whatYouBuild: [
      "Users can register & login",
      "Create Projects with descriptions",
      "Add Tasks to Projects with priority, status, due date",
      "Assign Tasks to Users",
      "Mark tasks Done / In Progress / Blocked"
    ],
    concepts: [
      { label: "@Entity & JPA", detail: "Map User, Project, Task, Comment to DB tables with relationships" },
      { label: "@Repository", detail: "JpaRepository<Task, Long> — findByProjectId(), findByAssigneeAndStatus()" },
      { label: "@Service + Impl", detail: "TaskService interface → TaskServiceImpl with business rules (can't assign to non-member)" },
      { label: "@RestController", detail: "CRUD endpoints: POST /projects, GET /projects/{id}/tasks, PATCH /tasks/{id}/status" },
      { label: "@Transactional", detail: "When creating a project, also create default 'Backlog' column — atomically" },
      { label: "Beans & Config", detail: "ModelMapper bean, ApplicationProperties @ConfigurationProperties" },
      { label: "DTOs & Validation", detail: "@Valid, @NotBlank, @Size — reject bad requests before they hit the DB" },
      { label: "Exception Handling", detail: "@ControllerAdvice — global error responses in one place" }
    ],
    structure: `taskmaster/
├── entity/
│   ├── User.java          @Entity, @OneToMany tasks
│   ├── Project.java       @Entity, @ManyToMany members
│   ├── Task.java          @Entity, @ManyToOne project/assignee
│   └── Comment.java       @Entity, @ManyToOne task/author
├── repository/
│   ├── UserRepository.java
│   ├── ProjectRepository.java
│   └── TaskRepository.java    ← findByProjectIdAndStatus()
├── service/
│   ├── TaskService.java        ← interface
│   └── impl/TaskServiceImpl.java
├── controller/
│   └── TaskController.java
├── dto/
│   ├── TaskDTO.java
│   └── CreateTaskRequest.java
└── config/
    └── AppConfig.java          ← ModelMapper bean`
  },
  {
    id: 2,
    tag: "Phase 2",
    title: "Add Authentication",
    subtitle: "Spring Security + JWT",
    duration: "Week 3",
    color: "#f59e0b",
    glow: "#f59e0b40",
    status: "GETS REAL",
    techBadges: ["Spring Security", "JWT", "BCrypt", "Filters", "UserDetails"],
    description: "Lock down the API. Only logged-in users can touch their own projects. Admins can see everything. This is where Spring Security clicks.",
    whatYouBuild: [
      "POST /auth/register → creates user, hashes password",
      "POST /auth/login → returns JWT token",
      "All /projects/** and /tasks/** require valid JWT",
      "Users can only modify their own tasks",
      "ADMIN role can delete any project"
    ],
    concepts: [
      { label: "SecurityFilterChain @Bean", detail: "Replaces old WebSecurityConfigurerAdapter — configure which routes need auth" },
      { label: "JwtAuthFilter", detail: "OncePerRequestFilter — reads JWT from header, validates, sets SecurityContext" },
      { label: "UserDetailsService", detail: "loadUserByUsername() — Spring calls this to verify credentials" },
      { label: "BCryptPasswordEncoder @Bean", detail: "Hash passwords before saving. Never store plain text." },
      { label: "@PreAuthorize", detail: "@PreAuthorize(\"#task.assignee == authentication.name\") — method-level security" },
      { label: "Roles & Authorities", detail: "ROLE_USER vs ROLE_ADMIN — control access at route and method level" }
    ],
    structure: `config/
└── SecurityConfig.java        ← The big one. All security rules here.

security/
├── JwtUtil.java               ← generateToken(), validateToken()
├── JwtAuthFilter.java         ← reads header → validates → sets context  
└── CustomUserDetailsService.java ← loads user from DB for Spring

// What SecurityConfig looks like:
@Bean
public SecurityFilterChain filterChain(HttpSecurity http) {
    return http
        .csrf(csrf -> csrf.disable())
        .authorizeHttpRequests(auth -> auth
            .requestMatchers("/auth/**").permitAll()
            .requestMatchers("/admin/**").hasRole("ADMIN")
            .anyRequest().authenticated()
        )
        .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class)
        .build();
}`
  },
  {
    id: 3,
    tag: "Phase 3",
    title: "Break It Into Microservices",
    subtitle: "One app → four services",
    duration: "Week 4–6",
    color: "#a78bfa",
    glow: "#a78bfa40",
    status: "LEVEL UP",
    techBadges: ["Spring Cloud", "Eureka", "API Gateway", "Feign Client", "Docker"],
    description: "Split the monolith into independent services. Each has its own DB, its own responsibility, its own deployment. This is production architecture.",
    whatYouBuild: [
      "user-service — register, login, JWT, profile",
      "project-service — projects and members",
      "task-service — tasks, assignments, status",
      "notification-service — email/in-app alerts on task assignment"
    ],
    concepts: [
      { label: "Eureka Service Registry", detail: "Services register themselves. 'Where is task-service running?' — Eureka knows." },
      { label: "API Gateway (Spring Cloud)", detail: "Single entry point. Routes /tasks/** to task-service, /projects/** to project-service" },
      { label: "Feign Client", detail: "@FeignClient(\"user-service\") — call another microservice like a local method, no RestTemplate boilerplate" },
      { label: "Inter-service Auth", detail: "Services trust each other via internal tokens. External calls still need JWT." },
      { label: "Distributed Config", detail: "Spring Cloud Config Server — one place to manage all service configs" },
      { label: "Docker Compose", detail: "docker-compose.yml spins up all 4 services + MySQL + Eureka with one command" }
    ],
    structure: `taskmaster-microservices/
├── api-gateway/             ← Port 8080 — routes all traffic
├── eureka-server/           ← Port 8761 — service registry
├── user-service/            ← Port 8081 — auth + users
├── project-service/         ← Port 8082 — projects
├── task-service/            ← Port 8083 — tasks (calls user-service via Feign)
├── notification-service/    ← Port 8084 — listens for events
└── docker-compose.yml       ← Starts the entire world`
  },
  {
    id: 4,
    tag: "Phase 4",
    title: "Add Kafka & Async Events",
    subtitle: "Event-driven architecture",
    duration: "Week 7–8",
    color: "#f43f5e",
    glow: "#f43f5e40",
    status: "PRO TIER",
    techBadges: ["Apache Kafka", "Spring Kafka", "@KafkaListener", "Events", "Async"],
    concepts: [
      { label: "Why Kafka?", detail: "task-service shouldn't wait for notification-service to send an email. Publish an event and move on." },
      { label: "@KafkaListener", detail: "notification-service listens to 'task-assigned' topic — reacts when task-service publishes" },
      { label: "KafkaTemplate", detail: "kafkaTemplate.send(\"task-assigned\", event) — fire and forget from task-service" },
      { label: "Event Sourcing intro", detail: "Every state change is an event. TaskCreatedEvent, TaskAssignedEvent, TaskCompletedEvent" },
      { label: "Resilience", detail: "If notification-service is down, events queue up. No data loss. Services are truly decoupled." }
    ],
    whatYouBuild: [
      "Task assigned → Kafka event published",
      "Notification service consumes event → sends email",
      "Task completed → project-service updates completion stats async",
      "Full audit log of all events"
    ],
    structure: `// task-service publishes:
@Service
public class TaskServiceImpl {
    @Autowired KafkaTemplate<String, TaskEvent> kafka;
    
    public Task assignTask(Long taskId, Long userId) {
        // ... save task
        kafka.send("task-events", new TaskAssignedEvent(taskId, userId));
        return task; // returns immediately, doesn't wait for notification
    }
}

// notification-service listens:
@KafkaListener(topics = "task-events", groupId = "notifications")
public void handleTaskEvent(TaskAssignedEvent event) {
    emailService.sendAssignmentEmail(event.getUserId(), event.getTaskId());
}`
  }
];

const springConcepts = [
  { term: "@Bean", when: "Phase 1", desc: "Method in @Configuration that returns an object Spring manages" },
  { term: "@Autowired", when: "Phase 1", desc: "Spring injects the dependency automatically — no new keyword needed" },
  { term: "@Transactional", when: "Phase 1", desc: "Wraps DB operations — rollback everything if anything fails" },
  { term: "@ControllerAdvice", when: "Phase 1", desc: "Global exception handler — one place for all error responses" },
  { term: "SecurityFilterChain", when: "Phase 2", desc: "Defines all security rules — replaces old WebSecurityConfigurerAdapter" },
  { term: "OncePerRequestFilter", when: "Phase 2", desc: "Your JWT filter extends this — runs once per request, validates token" },
  { term: "@FeignClient", when: "Phase 3", desc: "Declare an interface, Spring generates the HTTP client to call another service" },
  { term: "@KafkaListener", when: "Phase 4", desc: "Method gets called whenever a message arrives on a Kafka topic" },
];

export default function TaskMasterRoadmap() {
  const [activePhase, setActivePhase] = useState(1);
  const [activeTab, setActiveTab] = useState("concepts");
  const phase = phases.find(p => p.id === activePhase);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060910",
      fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
      color: "#e2e8f0",
      display: "flex",
      flexDirection: "column"
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap');
        ::-webkit-scrollbar { width: 4px; } 
        ::-webkit-scrollbar-track { background: #0d1117; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 4px; }
        .phase-btn:hover { transform: translateY(-1px); }
        .concept-row:hover { background: #0f1923 !important; }
      `}</style>

      {/* Hero Header */}
      <div style={{
        padding: "32px 40px 28px",
        background: "linear-gradient(180deg, #0d1420 0%, #060910 100%)",
        borderBottom: "1px solid #0f1f30",
        position: "relative",
        overflow: "hidden"
      }}>
        <div style={{
          position: "absolute", top: "-60px", right: "-60px",
          width: "300px", height: "300px",
          background: `radial-gradient(circle, ${phase.glow} 0%, transparent 70%)`,
          transition: "background 0.5s"
        }} />
        <div style={{ position: "relative" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: "#0f1923", border: "1px solid #1e2d3d",
            borderRadius: "20px", padding: "4px 12px",
            fontSize: "11px", color: "#64748b", marginBottom: "12px", letterSpacing: "0.05em"
          }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#22d3ee", display: "inline-block" }} />
            SPRING BOOT PROJECT ROADMAP
          </div>
          <h1 style={{
            margin: "0 0 6px", fontSize: "28px", fontWeight: 700,
            letterSpacing: "-0.8px", color: "#f8fafc"
          }}>
            TaskMaster — From Monolith to Microservices
          </h1>
          <p style={{ margin: 0, color: "#475569", fontSize: "14px" }}>
            A Task Management System that grows with your skills · JWT Auth · Kafka · Docker · Spring Cloud
          </p>
        </div>
      </div>

      {/* Phase Selector */}
      <div style={{
        display: "flex", gap: "0",
        background: "#0a0e1a",
        borderBottom: "1px solid #0f1f30",
        padding: "0 40px",
        overflowX: "auto"
      }}>
        {phases.map(p => (
          <button
            key={p.id}
            className="phase-btn"
            onClick={() => { setActivePhase(p.id); setActiveTab("concepts"); }}
            style={{
              background: "transparent",
              border: "none",
              borderBottom: activePhase === p.id ? `2px solid ${p.color}` : "2px solid transparent",
              padding: "16px 24px",
              cursor: "pointer",
              color: activePhase === p.id ? p.color : "#475569",
              fontWeight: activePhase === p.id ? 600 : 400,
              fontSize: "13px",
              whiteSpace: "nowrap",
              transition: "all 0.2s",
              display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "2px"
            }}
          >
            <span style={{ fontSize: "10px", letterSpacing: "0.08em", opacity: 0.7 }}>{p.tag} · {p.duration}</span>
            <span>{p.title}</span>
          </button>
        ))}
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {/* Left Panel */}
        <div style={{
          width: "320px", minWidth: "320px",
          background: "#080c14",
          borderRight: "1px solid #0f1f30",
          overflowY: "auto",
          padding: "24px"
        }}>
          {/* Phase badge */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "6px",
            background: `${phase.color}15`,
            border: `1px solid ${phase.color}40`,
            color: phase.color,
            borderRadius: "6px", padding: "4px 10px",
            fontSize: "11px", fontWeight: 700, letterSpacing: "0.1em",
            marginBottom: "14px"
          }}>
            {phase.status}
          </div>

          <h2 style={{ margin: "0 0 4px", fontSize: "18px", fontWeight: 700, color: "#f1f5f9" }}>
            {phase.title}
          </h2>
          <p style={{ margin: "0 0 16px", fontSize: "12px", color: "#64748b" }}>{phase.subtitle}</p>
          <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#94a3b8", lineHeight: "1.7" }}>
            {phase.description}
          </p>

          {/* Tech badges */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "24px" }}>
            {phase.techBadges.map(t => (
              <span key={t} style={{
                background: "#0f1923", border: "1px solid #1e293b",
                borderRadius: "4px", padding: "3px 8px",
                fontSize: "11px", color: "#64748b", fontFamily: "'DM Mono', monospace"
              }}>{t}</span>
            ))}
          </div>

          {/* What you build */}
          <div style={{
            background: "#0d1420", border: "1px solid #1e293b",
            borderRadius: "8px", padding: "14px"
          }}>
            <div style={{ fontSize: "11px", color: "#475569", letterSpacing: "0.06em", marginBottom: "10px" }}>
              WHAT YOU BUILD
            </div>
            {phase.whatYouBuild.map((item, i) => (
              <div key={i} style={{
                display: "flex", gap: "8px", marginBottom: "8px",
                fontSize: "12.5px", color: "#94a3b8", lineHeight: "1.5"
              }}>
                <span style={{ color: phase.color, marginTop: "2px", flexShrink: 0 }}>▸</span>
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Right Panel */}
        <div style={{ flex: 1, overflowY: "auto", padding: "24px 32px" }}>
          {/* Tabs */}
          <div style={{ display: "flex", gap: "4px", marginBottom: "20px" }}>
            {["concepts", "structure"].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  background: activeTab === tab ? "#0f1923" : "transparent",
                  border: activeTab === tab ? `1px solid ${phase.color}50` : "1px solid transparent",
                  borderRadius: "6px", padding: "7px 14px",
                  cursor: "pointer", fontSize: "12px", fontWeight: 500,
                  color: activeTab === tab ? phase.color : "#475569",
                  transition: "all 0.15s"
                }}
              >
                {tab === "concepts" ? "⚙️ Spring Concepts" : "📁 Project Structure"}
              </button>
            ))}
          </div>

          {activeTab === "concepts" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {phase.concepts.map((c, i) => (
                <div key={i} className="concept-row" style={{
                  background: "#080c14",
                  border: "1px solid #0f1f30",
                  borderRadius: "8px",
                  padding: "14px 16px",
                  display: "flex", gap: "14px", alignItems: "flex-start",
                  transition: "background 0.15s"
                }}>
                  <code style={{
                    background: `${phase.color}15`,
                    color: phase.color,
                    borderRadius: "4px", padding: "2px 8px",
                    fontSize: "12px", fontFamily: "'DM Mono', monospace",
                    whiteSpace: "nowrap", flexShrink: 0, marginTop: "1px"
                  }}>{c.label}</code>
                  <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8", lineHeight: "1.6" }}>
                    {c.detail}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === "structure" && (
            <pre style={{
              background: "#0d1117",
              border: "1px solid #1e2a3a",
              borderRadius: "10px",
              padding: "20px 24px",
              fontSize: "12.5px",
              lineHeight: "1.9",
              color: "#94a3b8",
              fontFamily: "'DM Mono', monospace",
              overflowX: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word"
            }}>
              {phase.structure.split('\n').map((line, i) => {
                const isComment = line.includes('←');
                const isAnnotation = line.trim().startsWith('@') || line.includes('@Bean') || line.includes('@Kafka');
                const isFile = line.includes('.java') || line.includes('.yml') || line.includes('.properties');
                return (
                  <div key={i} style={{
                    color: isComment ? '#4a6741' : isAnnotation ? '#79c0ff' : isFile ? '#e2e8f0' : '#94a3b8'
                  }}>{line}</div>
                );
              })}
            </pre>
          )}
        </div>
      </div>

      {/* Bottom — Spring Concepts Reference */}
      <div style={{
        borderTop: "1px solid #0f1f30",
        background: "#080c14",
        padding: "16px 40px"
      }}>
        <div style={{ fontSize: "10px", color: "#334155", letterSpacing: "0.08em", marginBottom: "10px" }}>
          QUICK REFERENCE — CONCEPTS BY PHASE
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {springConcepts.map((c, i) => {
            const phaseColor = phases.find(p => p.tag.includes(c.when.split(" ")[1]))?.color || "#64748b";
            return (
              <div key={i} title={c.desc} style={{
                background: "#0a0e1a",
                border: `1px solid ${phaseColor}30`,
                borderRadius: "5px",
                padding: "4px 10px",
                fontSize: "11px",
                fontFamily: "'DM Mono', monospace",
                color: phaseColor,
                cursor: "default"
              }}>
                {c.term}
                <span style={{ color: "#1e293b", marginLeft: "6px" }}>{c.when}</span>
              </div>
            );
          })}
          <span style={{ fontSize: "11px", color: "#1e293b", alignSelf: "center" }}>
            · hover for description
          </span>
        </div>
      </div>
    </div>
  );
}
