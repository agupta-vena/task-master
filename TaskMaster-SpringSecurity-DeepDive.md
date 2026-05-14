# Spring Security + JWT — Complete Deep Dive
> Every concept explained · Every question answered · Full execution flow

---

## 1. Why Security Exists — The Problem

Without Spring Security, your API is completely open:

```
GET  /api/users        → anyone sees all users and emails
DELETE /api/tasks/1    → anyone deletes anyone's tasks
POST /api/projects     → anyone creates projects as any user
```

No way to know WHO is making the request. No way to restrict WHAT they can do.

We need two things:
- **Authentication** — WHO are you? (verify identity)
- **Authorization** — WHAT can you do? (verify permissions)

---

## 2. Authentication vs Authorization

These are two completely separate concerns — most developers implement authentication but forget authorization (a real vulnerability called BOLA — Broken Object Level Authorization, consistently in OWASP Top 10).

| Concept | Question | Example |
|---|---|---|
| Authentication | WHO are you? | Your JWT token says you are "anurag" — we verify this is true |
| Authorization | WHAT can you do? | You are "anurag" but can you delete THIS task? Only if you own it. |

**Phase 2 built:** Authentication (JWT token validation)
**Before Phase 3:** Authorization (ownership checks + role-based access)

---

## 3. How JWT Works

### What is a JWT?

JWT (JSON Web Token) is a way to prove identity without storing anything on the server.

```
eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhbnVyYWcifQ.SflKxwRJSMeKKF2QT4fwpM
      HEADER                    PAYLOAD              SIGNATURE
```

- **Header** — algorithm used (`{ "alg": "HS256" }`)
- **Payload** — the data (`{ "sub": "anurag", "iat": 1234, "exp": 5678 }`)
- **Signature** — `HMACSHA256(header + payload, SECRET_KEY)`

> ⚠️ **JWT payload is NOT encrypted** — it's just Base64 encoded. Anyone can decode it. Never put passwords or sensitive data in the payload.

### Why JWT over Sessions?

| Session-based (old way) | JWT (our way) |
|---|---|
| Server stores session in memory/DB | Server stores NOTHING |
| Client sends session ID in cookie | Client sends JWT in header |
| Server looks up session on every request | Server validates signature — no DB lookup |
| Doesn't scale — all servers need session store | Scales perfectly — any server can validate |
| Stateful | Stateless |

### How JWT proves identity without a DB lookup

```
LOGIN:
Server signs: header + payload + SECRET_KEY = signature
Token = header.payload.signature → sent to client
Server forgets the token completely

EVERY REQUEST:
Server receives token
Re-computes: HMACSHA256(header + payload, SECRET_KEY)
Matches signature in token? → valid ✅
Doesn't match? → tampered → rejected ❌
```

The SECRET_KEY never leaves the server. The math proves authenticity.

**Analogy:** Think of it like a wax seal on a letter. Only the king has the stamp (SECRET_KEY). Anyone can verify the seal is genuine. If someone breaks the seal and rewrites the letter, the seal won't match anymore. The king never keeps a list of all letters sent — the seal itself is the proof.

### Where is the token stored?

The server does NOT store the token anywhere. That's the whole point of stateless JWT.

```
Server generates token → sends to client → forgets it

Client stores it:
  Browser  → localStorage or sessionStorage
  Mobile   → secure OS storage
  Postman  → you copy-paste it manually
```

### The Secret Key

The JWT secret in `application.properties` is a random hex string — at least 64 hex characters (256 bits) required for HS256.

```properties
jwt.secret=404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970
```

**Why Base64 encoded?** The actual secret is raw binary bytes — unprintable characters you can't put in a text file. Base64 converts it to a safe printable string for storage.

```
Raw bytes (binary, unprintable)
      ↓ Base64 encode
Printable string → stored in application.properties
      ↓ @Value injects as String
secretKey = "404E63..."
      ↓ Decoders.BASE64.decode()
Raw bytes again → Keys.hmacShaKeyFor() → SecretKey object
```

> **In production:** Secret key NEVER goes in `application.properties`. It goes in environment variables, AWS Secrets Manager, or Vault. If someone gets the secret, they can forge tokens for any user.

---

## 4. The Five Files — What They Are

Before going deep on each file, here's the map:

| File | Job |
|---|---|
| `JwtUtil.java` | Token factory — creates and validates JWT strings |
| `UserDetailService.java` | Bridge — teaches Spring how to find your users in DB |
| `JwtAuthFilter.java` | Gatekeeper — runs on every request, validates the token |
| `SecurityConfig.java` | Rulebook — defines which routes need auth, wires everything |
| `AuthController.java` | Entry point — public register + login endpoints |

---

## 5. JwtUtil.java — Deep Dive

### Why @Component?

`@Value` only works on Spring-managed beans. Without `@Component`, Spring never creates this object, so `@Value` injections never happen:

```java
// Without @Component:
public class JwtUtil {
    @Value("${jwt.secret}")
    private String secretKey; // ← null forever, Spring never touched this
}

// With @Component:
@Component
public class JwtUtil {
    @Value("${jwt.secret}")
    private String secretKey; // ← "404E63..." injected from application.properties ✅
}
```

`application.properties` is the **source** of values. `@Value` is the **mechanism** to inject them. But `@Value` only works if Spring manages the class.

### getSigningKey() — Why does it exist?

You can't use the Base64 string directly to sign a JWT. The JJWT library needs a proper `SecretKey` object. This method converts the string:

```java
private SecretKey getSigningKey() {
    // Step 1: decode Base64 string → raw bytes
    byte[] keyBytes = Decoders.BASE64.decode(secretKey);

    // Step 2: wrap bytes in HMAC-SHA SecretKey object
    return Keys.hmacShaKeyFor(keyBytes);

    // Like: you have a key code (string)
    // and need to cut the actual physical key (SecretKey)
}
```

**Why encode in properties if we decode here?** We didn't encode it — it was already in Base64 format so it can be stored as readable text in a properties file. Raw bytes can't go in a text file.

### generateToken() — Why does it exist?

Called ONCE — when the user logs in successfully. Creates a signed JWT:

```java
String generateToken(String username) {
    return Jwts.builder()
        .subject(username)       // WHO: stored as "sub" claim
        .issuedAt(new Date())    // WHEN created: for auditing
        .expiration(new Date(System.currentTimeMillis() + expiration)) // WHEN expires
        .signWith(getSigningKey()) // PROOF: signed with secret key
        .compact();              // BUILD: produces "eyJhbGci..." string
}
```

Without this — you'd have no way to issue tokens. Login would work but return nothing useful.

### extractUsername() — Why does it exist?

Called on every authenticated request. Reads WHO is inside the token:

```java
String extractUsername(String token) {
    return Jwts.parser()
        .verifyWith(getSigningKey()) // verify signature first
        .build()
        .parseSignedClaims(token)    // decode + verify
        .getPayload()                // get the claims (middle part)
        .getSubject();               // get "sub" = username
}
```

If someone tampers with the token payload, `.verifyWith()` re-computes the signature — it won't match — `JwtException` thrown immediately.

Without this — you'd have a valid token but no way to know WHO it belongs to.

### isTokenExpired() and isTokenValid() — Why do they exist?

```java
private boolean isTokenExpired(String token) {
    return Jwts.parser()
        .verifyWith(getSigningKey()).build()
        .parseSignedClaims(token)
        .getPayload()
        .getExpiration()
        .before(new Date()); // is expiry date in the past?
}

boolean isTokenValid(String token, String username) {
    return extractUsername(token).equals(username) // right user?
        && !isTokenExpired(token);                 // not expired?
}
```

**Why check username match?** The token contains the username. If we load user "bob" from DB but the token says "anurag" → mismatch → rejected. Each token is bound to exactly one user.

Without these — expired tokens and mismatched tokens would be accepted forever.

---

## 6. UserDetailService.java — Deep Dive

### The Two Worlds Problem

Spring Security and your app don't know about each other:

```
Your World                    Spring Security's World
──────────────────            ──────────────────────────
User.java (entity)            UserDetails interface
UserRepository.java           GrantedAuthority
MySQL / H2 database           AuthenticationManager
UserRole enum                 SecurityContext
```

`UserDetailService` implements `UserDetailsService` — the bridge that connects both.

### Why implement UserDetailsService?

Spring Security calls `loadUserByUsername()` in TWO situations:

```
1. During LOGIN:
   authenticationManager.authenticate(token)
   → internally calls loadUserByUsername("anurag")
   → loads user from DB
   → compares hashed passwords

2. During REQUEST validation (in JwtAuthFilter):
   userDetailService.loadUserByUsername(username)
   → loads user to get their authorities/roles
   → used to set authentication in SecurityContext
```

```java
@Component
@RequiredArgsConstructor
public class UserDetailService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String username)
                                throws UsernameNotFoundException {
        User user = userRepository.findByUsername(username)
            .orElseThrow(() -> new UsernameNotFoundException(
                "User not found: " + username));

        // Convert YOUR User entity to Spring's UserDetails object
        return org.springframework.security.core.userdetails.User
            .withUsername(user.getUsername())
            .password(user.getPassword())   // BCrypt hashed
            .roles(user.getRole().name())   // "USER" or "ADMIN"
            .build();
    }
}
```

### Why return Spring's User object, not your entity?

Spring Security only understands `UserDetails` interface. Your `User` entity is JPA — Spring Security has no idea how to read it. You convert it to Spring's own `User` class which implements `UserDetails`. Think of it as translation — your data in Spring's format.

### The console confirmation

```
Before: "configured with UserDetailsService bean with name inMemoryUserDetailsManager"
After:  "configured with UserDetailsService bean with name userDetailService"
```

That console change confirms Spring is now using YOUR database instead of its built-in fake in-memory store.

Without this file — Spring would use the default in-memory user store. Your database users would never be found. Login would always fail.

---

## 7. JwtAuthFilter.java — Deep Dive

### What is it?

The direct equivalent of **Express middleware** in MERN stack:

| Express Middleware | Spring Filter |
|---|---|
| `(req, res, next)` | `(request, response, filterChain)` |
| `next()` | `filterChain.doFilter(request, response)` |
| `req.user = decoded` | `SecurityContextHolder.setAuthentication()` |
| `app.use('/api', middleware)` | `.addFilterBefore(jwtAuthFilter, ...)` in SecurityConfig |
| `jwt.verify(token, secret)` | `jwtUtil.isTokenValid(token, username)` |

### Why extends OncePerRequestFilter?

When an exception is thrown in a controller, Spring internally creates a second dispatch to `/error` endpoint (its built-in error handler). This means the filter chain runs twice on the same request:

```
Dispatch 1 — GET /api/tasks/999
→ JwtAuthFilter runs
→ Controller throws ResourceNotFoundException
→ Spring forwards internally to /error

Dispatch 2 — GET /error (client never sees this)
→ Filter chain runs AGAIN
→ JwtAuthFilter would run AGAIN without protection
```

`OncePerRequestFilter` marks the request after first execution and skips on second:

```java
// Internally does this:
request.setAttribute("jwtAuthFilter.FILTERED", true);
// Next time: already filtered? → skip
```

> Note: Our `@RestControllerAdvice` with `@ExceptionHandler(Exception.class)` catches everything before it reaches `/error` — so in our app the second dispatch rarely happens. `OncePerRequestFilter` is a safety net.

### Why does the filter run on ALL routes including public ones?

The filter is registered globally — it runs on every request. But it doesn't block anything itself:

```java
// No token? Just pass through without setting authentication
if (authHeader == null || !authHeader.startsWith("Bearer ")) {
    filterChain.doFilter(request, response); // passes through
    return; // doesn't block, doesn't set auth
}
```

Then SecurityConfig decides based on rules:
- `/auth/**` → `permitAll()` → allowed through even without authentication
- `/api/**` → `authenticated()` → SecurityContext empty → 401

**The filter fills the SecurityContext. SecurityConfig decides if that's enough.**

### What is SecurityContextHolder?

A **per-request, per-thread temporary box** that holds the current user's identity.

**Managed by Spring** — Spring creates it empty at request start, clears it at request end.
**Filled by you** — JwtAuthFilter puts the user identity inside it.

```
Spring creates empty context    ← automatic
        ↓
JwtAuthFilter fills it          ← YOU wrote this
        ↓
Spring reads it to allow/block  ← automatic
        ↓
Controller can read it          ← you can access current user
        ↓
Spring clears it                ← automatic
```

### Why ThreadLocal?

Each HTTP request runs in its own thread. SecurityContextHolder uses `ThreadLocal` under the hood — a variable that has a different value per thread:

```
Thread 1 (anurag's request):  SecurityContext { authentication: "anurag" }
Thread 2 (bob's request):     SecurityContext { authentication: "bob" }
```

They never mix. Completely isolated. Safe for thousands of concurrent requests.

### One thread per request, NOT one thread per user

```
User "anurag" makes 5 requests simultaneously → 5 threads, all say "anurag"
User "anurag" makes 0 requests right now → 0 threads for anurag

Thread lifecycle:
Thread #7 handles anurag's request → finishes → SecurityContext CLEARED
Thread #7 handles bob's request    → finishes → SecurityContext CLEARED
Thread #7 handles alice's request  → finishes → SecurityContext CLEARED
```

Same thread serves different users at different times. Clearing the SecurityContext at request end is critical — otherwise Thread #7 would think it's still "anurag" when bob's request comes in.

### UsernamePasswordAuthenticationToken — Two Constructors

```java
// Constructor 1 — TWO parameters — NOT authenticated
new UsernamePasswordAuthenticationToken(principal, credentials);
// setAuthenticated(false) internally
// Spring treats as "unverified identity"

// Constructor 2 — THREE parameters — IS authenticated
new UsernamePasswordAuthenticationToken(principal, credentials, authorities);
// setAuthenticated(true) internally
// Spring treats as "verified identity"
```

We use the **3-parameter constructor** in JwtAuthFilter because we already verified via JWT:

```java
UsernamePasswordAuthenticationToken authToken =
    new UsernamePasswordAuthenticationToken(
        userDetails,                     // WHO: verified ✅
        null,                            // credentials: not needed anymore
        userDetails.getAuthorities()     // WHAT roles: [ROLE_USER]
    );
// authenticated = true → SecurityContext accepts it
// Spring Security's anyRequest().authenticated() check → passes ✅
```

The 2-parameter constructor is used internally by `authenticationManager` during login — when credentials haven't been verified yet.

### Why check getAuthentication() == null?

```java
if (username != null
    && SecurityContextHolder.getContext().getAuthentication() == null) {
```

Prevents overwriting an authentication already set earlier in the filter chain. `OncePerRequestFilter` already handles most cases — this is an additional defensive guard.

Without JwtAuthFilter — every request would reach controllers unauthenticated. No token validation. Anyone could call anything. SecurityConfig rules would have no identity to check against.

---

## 8. SecurityConfig.java — Deep Dive

### Why @Configuration?

Tells Spring this class contains `@Bean` method definitions. Spring reads this class on startup and registers everything inside.

### Why @EnableMethodSecurity?

Enables `@PreAuthorize` on individual controller/service methods. Without it, `@PreAuthorize("hasRole('ADMIN')")` is silently ignored — it compiles but does nothing at runtime.

### SecurityFilterChain — Every Line Explained

```java
@Bean
public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
    return http

        // CSRF = Cross-Site Request Forgery protection
        // Needed for browser sessions (cookies).
        // We use JWT in Authorization header — not cookies.
        // CSRF attacks don't apply to us → disable.
        .csrf(csrf -> csrf.disable())

        // H2 console uses HTML <iframe> frames.
        // Spring Security blocks frames by default (clickjacking protection).
        // Disable so H2 console works in browser.
        .headers(h -> h.frameOptions(f -> f.disable()))

        // ROUTE RULES — order matters, first match wins
        .authorizeHttpRequests(auth -> auth
            .requestMatchers("/auth/**").permitAll()       // public
            .requestMatchers("/h2-console/**").permitAll() // public
            .anyRequest().authenticated()                  // everything else: need token
        )

        // Spring Security 6 defaults to 403 for missing credentials.
        // REST standard: missing credentials = 401 Unauthorized.
        // This fixes it.
        .exceptionHandling(ex -> ex
            .authenticationEntryPoint((req, res, e) ->
                res.sendError(HttpServletResponse.SC_UNAUTHORIZED))
        )

        // STATELESS: no HTTP sessions, no cookies.
        // Every request independently authenticated via JWT.
        // Server remembers nothing between requests.
        .sessionManagement(s -> s
            .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
        )

        // Register JwtAuthFilter to run BEFORE Spring's default filter.
        // Our filter sets authentication → Spring's filter sees it's done → skips.
        .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
        .build();
}
```

### BCryptPasswordEncoder Bean — Why @Bean?

```java
@Bean
public BCryptPasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
}
```

Why not just `new BCryptPasswordEncoder()` in AuthController directly?

1. **Spring Security needs it** — Spring auto-detects `PasswordEncoder` beans for login comparison. A locally created instance wouldn't be detected.
2. **Singleton** — BCrypt is expensive to initialize. One shared instance is better.
3. **Consistency** — same encoder used everywhere: registration and login must use the same algorithm and settings.

```
"pass123" → BCrypt → "$2a$10$xK9mQ..." (stored in DB)
Login "pass123" → BCrypt → "$2a$10$xK9mQ..." → matches ✅
Login "wrong"   → BCrypt → "$2a$10$zZ3p..." → no match ❌
```

> BCrypt always produces a different hash for the same input (random salt embedded in hash). But `BCrypt.matches()` knows how to verify — the salt is in the hash itself.

### AuthenticationManager Bean — Why expose it?

```java
@Bean
public AuthenticationManager authenticationManager(
        AuthenticationConfiguration config) throws Exception {
    return config.getAuthenticationManager();
}
```

Spring creates `AuthenticationManager` internally but doesn't expose it as a bean by default. We expose it so `AuthController` can inject and call it during login:

```java
authenticationManager.authenticate(
    new UsernamePasswordAuthenticationToken(username, password)
);
```

Without this — `AuthController` can't inject `AuthenticationManager` → `NoSuchBeanDefinitionException` at runtime → login endpoint crashes.

---

## 9. AuthController.java — Deep Dive

### Register Flow

```java
@PostMapping("/register")
public ResponseEntity<UserResponse> registerUser(@RequestBody CreateUserRequest request) {
    request.setPassword(passwordEncoder.encode(request.getPassword()));
    return ResponseEntity.status(201).body(userService.createUser(request));
}
```

```
Client sends: { "userName": "anurag", "password": "pass123" }
        ↓
passwordEncoder.encode("pass123") → "$2a$10$xK9..."
        ↓
request.setPassword("$2a$10$xK9...") ← must set back!
        ↓                               encode() just returns, doesn't modify
userService.createUser(request) → saves hashed password to DB ✅
        ↓
Return 201 + UserResponse (no password field)
```

### Login Flow

```java
@PostMapping("/login")
public ResponseEntity<AuthResponse> loginUser(@RequestBody LoginRequest request) {
    authenticationManager.authenticate(
        new UsernamePasswordAuthenticationToken(
            request.getUsername(), request.getPassword()
        )
    );
    AuthResponse response = new AuthResponse();
    response.setToken(jwtUtil.generateToken(request.getUsername()));
    response.setUsername(request.getUsername());
    return ResponseEntity.ok(response);
}
```

```
Client sends: { "username": "anurag", "password": "pass123" }
        ↓
authenticationManager.authenticate()
  → calls UserDetailService.loadUserByUsername("anurag")
  → loads user from DB
  → BCrypt.matches("pass123", "$2a$10$xK9...") → true ✅
  → throws BadCredentialsException if wrong ❌
        ↓
jwtUtil.generateToken("anurag") → "eyJhbGci..."
        ↓
Return 200 + { token: "eyJhbGci...", username: "anurag" }
```

---

## 10. Production Considerations

Pure stateless JWT like ours is rare for user-facing production apps. The problem:

```
User gets hacked → attacker has their token
You want to invalidate immediately
→ YOU CAN'T. Server stores nothing. Token valid until expiry.
```

**Production standard — Access + Refresh tokens:**

```
Access token  → expires in 15 minutes (short-lived)
Refresh token → expires in 7 days, stored in DB

Every 15 min → client uses refresh token to get new access token silently
Logout       → delete refresh token from DB → can't get new access tokens
Hacked?      → revoke refresh token → attacker's access token dies in 15 min
```

**Other production concerns:**
- HTTPS mandatory — JWT is signed not encrypted, plain text over HTTP
- Secret key rotation — if secret leaks, all tokens compromised
- Token storage — httpOnly cookies safer than localStorage (XSS protection)

For learning and microservice-to-microservice communication — pure stateless JWT like ours is perfectly fine.

---

## 11. Complete Execution Flow — Every File, Every Method

This is the full picture. Every file, every method, in execution order. What it does, why it does it, what breaks without it.

---

### FLOW 1 — Application Startup

```
Spring Boot starts
        ↓
Reads application.properties
  → jwt.secret loaded into Environment
  → jwt.expiration loaded into Environment
        ↓
Component scan finds @Component, @Service, @Repository, @Controller, @Configuration
        ↓
Creates beans in dependency order:

1. UserRepository          → @Repository, extends JpaRepository
   WHY: needed by UserDetailService and UserServiceImpl
   WITHOUT IT: no DB access for users, app crashes

2. JwtUtil                 → @Component
   WHY: needed by JwtAuthFilter and AuthController
   @Value injects jwt.secret and jwt.expiration
   WITHOUT IT: no token generation or validation

3. UserDetailService       → @Component, implements UserDetailsService
   WHY: Spring Security needs it to load users from DB
   WITHOUT IT: Spring uses in-memory fake users, real users can't login

4. BCryptPasswordEncoder   → @Bean in SecurityConfig
   WHY: needed by AuthController (register) and Spring Security (login)
   WITHOUT IT: passwords stored plain text, login comparison fails

5. AuthenticationManager   → @Bean in SecurityConfig
   WHY: needed by AuthController to process login
   WITHOUT IT: AuthController crashes with NoSuchBeanDefinitionException

6. JwtAuthFilter           → @Component, extends OncePerRequestFilter
   WHY: needed by SecurityConfig to register in filter chain
   WITHOUT IT: no token validation on any request

7. SecurityFilterChain     → @Bean in SecurityConfig
   WHY: defines all security rules and filter chain
   WITHOUT IT: Spring uses default security (random password, blocks everything)
        ↓
App ready — listening on port 8080
```

---

### FLOW 2 — Register (POST /auth/register)

```
Client: POST /auth/register
Body: { "userName": "anurag", "email": "a@test.com", "password": "pass123" }
        ↓
FILTER CHAIN:
JwtAuthFilter.doFilterInternal()
  → reads Authorization header → null
  → no token → filterChain.doFilter() → passes through
  → SecurityContext stays empty
        ↓
SECURITY CONFIG CHECK:
/auth/** → permitAll() → allowed even without authentication ✅
        ↓
AuthController.registerUser()
  → receives CreateUserRequest
  → passwordEncoder.encode("pass123") → "$2a$10$xK9..."
  → request.setPassword("$2a$10$xK9...")
  → userService.createUser(request)
        ↓
UserServiceImpl.createUser()
  → User.builder()
      .username("anurag")
      .email("a@test.com")
      .password("$2a$10$xK9...") ← hashed
      .role(UserRole.USER)
      .build()
  → userRepository.save(user) → INSERT INTO users (...)
  → toResponse(saved) → UserResponse
        ↓
Response: 201 Created
{ "id": 1, "userName": "anurag", "email": "a@test.com", "role": "USER" }

WITHOUT AuthController: no public register endpoint
WITHOUT BCryptEncoder: plain text password saved to DB
WITHOUT UserService: no business logic, controller talks to DB directly (wrong)
WITHOUT UserRepository: no DB save
```

---

### FLOW 3 — Login (POST /auth/login)

```
Client: POST /auth/login
Body: { "username": "anurag", "password": "pass123" }
        ↓
FILTER CHAIN:
JwtAuthFilter.doFilterInternal()
  → no Authorization header → passes through
  → SecurityContext stays empty
        ↓
SECURITY CONFIG CHECK:
/auth/** → permitAll() → allowed ✅
        ↓
AuthController.loginUser()
  → receives LoginRequest { username: "anurag", password: "pass123" }
  → authenticationManager.authenticate(
        new UsernamePasswordAuthenticationToken("anurag", "pass123")
        ← 2-param constructor, not yet verified
    )
        ↓
INSIDE AuthenticationManager:
  → calls UserDetailService.loadUserByUsername("anurag")
        ↓
UserDetailService.loadUserByUsername("anurag")
  → userRepository.findByUsername("anurag")
  → SELECT * FROM users WHERE username = 'anurag'
  → returns User entity
  → converts to Spring's UserDetails:
      User.withUsername("anurag")
          .password("$2a$10$xK9...") ← hashed from DB
          .roles("USER")
          .build()
        ↓
BACK IN AuthenticationManager:
  → BCrypt.matches("pass123", "$2a$10$xK9...") → true ✅
  → authentication successful
  → throws BadCredentialsException if false ❌
        ↓
BACK IN AuthController:
  → jwtUtil.generateToken("anurag")
        ↓
JwtUtil.generateToken("anurag")
  → getSigningKey()
      → Decoders.BASE64.decode(secretKey) → raw bytes
      → Keys.hmacShaKeyFor(bytes) → SecretKey
  → Jwts.builder()
      .subject("anurag")
      .issuedAt(now)
      .expiration(now + 86400000ms)
      .signWith(SecretKey)
      .compact()
  → returns "eyJhbGci..."
        ↓
AuthController builds AuthResponse:
  { token: "eyJhbGci...", username: "anurag" }
        ↓
Response: 200 OK
{ "token": "eyJhbGci...", "username": "anurag" }

WITHOUT AuthenticationManager bean: AuthController crashes
WITHOUT UserDetailService: Spring can't find "anurag" in DB, login always fails
WITHOUT JwtUtil.generateToken: no token to return, client can't authenticate
WITHOUT BCryptEncoder bean: Spring uses wrong encoder, password comparison fails
```

---

### FLOW 4 — Authenticated Request (GET /api/users)

```
Client: GET /api/users
Headers: Authorization: Bearer eyJhbGci...
        ↓
FILTER CHAIN:
JwtAuthFilter.doFilterInternal()

  Step 1: Read header
  → authHeader = "Bearer eyJhbGci..."
  → not null, starts with "Bearer " ✅

  Step 2: Extract token
  → token = authHeader.substring(7) = "eyJhbGci..."

  Step 3: Extract username
  → jwtUtil.extractUsername("eyJhbGci...")
        ↓
  JwtUtil.extractUsername()
    → getSigningKey() → SecretKey
    → Jwts.parser().verifyWith(SecretKey).build()
    → parseSignedClaims(token) ← verifies signature
    → getPayload().getSubject() → "anurag"

  Step 4: Check SecurityContext
  → getAuthentication() == null → true (context is empty)
  → proceed ✅

  Step 5: Load user from DB
  → userDetailService.loadUserByUsername("anurag")
  → SELECT * FROM users WHERE username = 'anurag'
  → returns UserDetails { username: "anurag", roles: [ROLE_USER] }

  Step 6: Validate token
  → jwtUtil.isTokenValid("eyJhbGci...", "anurag")
    → extractUsername(token).equals("anurag") → true ✅
    → !isTokenExpired(token) → true ✅
    → returns true ✅

  Step 7: Set authentication
  → new UsernamePasswordAuthenticationToken(
        userDetails,               // principal
        null,                      // credentials
        userDetails.getAuthorities() // [ROLE_USER]
        ← 3-param constructor → authenticated = true
    )
  → authToken.setDetails(WebAuthenticationDetailsSource...)
  → SecurityContextHolder.getContext().setAuthentication(authToken)
  → SecurityContext now holds "anurag" ✅

  Step 8: Continue chain
  → filterChain.doFilter(request, response)
        ↓
SECURITY CONFIG CHECK:
  → anyRequest().authenticated()
  → SecurityContext has authentication → isAuthenticated() = true ✅
  → request allowed through
        ↓
UserController.getAllUsers()
  → userService.getAllUsers()
        ↓
UserServiceImpl.getAllUsers()
  → userRepository.findAll()
  → SELECT * FROM users
  → .stream().map(this::toResponse).toList()
  → List<UserResponse>
        ↓
Response: 200 OK
[ { "id": 1, "userName": "anurag", ... }, ... ]

WITHOUT JwtAuthFilter: SecurityContext always empty → every request 401
WITHOUT SecurityConfig rules: no route protection, everything public
WITHOUT JwtUtil.extractUsername: can't know WHO the token belongs to
WITHOUT UserDetailService: can't load user to set in SecurityContext
WITHOUT 3-param constructor: authenticated = false → Spring blocks → 401
```

---

### FLOW 5 — Request with No Token

```
Client: GET /api/users (no Authorization header)
        ↓
JwtAuthFilter.doFilterInternal()
  → authHeader = null
  → null check fails → filterChain.doFilter() immediately
  → SecurityContext stays EMPTY
        ↓
SECURITY CONFIG CHECK:
  → anyRequest().authenticated()
  → SecurityContext empty → isAuthenticated() = false
  → exceptionHandling authenticationEntryPoint triggered
  → response.sendError(401, "Unauthorized")
        ↓
Response: 401 Unauthorized
{ "error": "Unauthorized" }
```

---

### FLOW 6 — Request with Tampered Token

```
Client: GET /api/users
Headers: Authorization: Bearer eyJhbGci...TAMPERED...
        ↓
JwtAuthFilter.doFilterInternal()
  → extracts token
  → jwtUtil.extractUsername(token)
        ↓
  JwtUtil.extractUsername()
    → Jwts.parser().verifyWith(SecretKey)
    → parseSignedClaims(token)
    → re-computes HMACSHA256(header + payload, SecretKey)
    → doesn't match signature in token ← tampered
    → throws JwtException
        ↓
JwtAuthFilter catches exception (or Spring does)
  → SecurityContext stays empty
        ↓
SECURITY CONFIG CHECK:
  → not authenticated → 401 Unauthorized ❌
        ↓
Response: 401 Unauthorized
```

---

### FLOW 7 — Request with Expired Token

```
Client: GET /api/users
Headers: Authorization: Bearer eyJhbGci... (expired 2 hours ago)
        ↓
JwtAuthFilter.doFilterInternal()
  → extracts token
  → jwtUtil.extractUsername(token) → "anurag" (signature valid)
  → loads user from DB
  → jwtUtil.isTokenValid(token, "anurag")
        ↓
  JwtUtil.isTokenValid()
    → extractUsername(token).equals("anurag") → true ✅
    → !isTokenExpired(token)
        ↓
    JwtUtil.isTokenExpired()
      → getExpiration().before(new Date())
      → expiry was 2 hours ago → before now → true (expired)
    → !true → false ❌
    → isTokenValid returns false
        ↓
  SecurityContext never filled
        ↓
Response: 401 Unauthorized
```

---

## 12. Summary — What Breaks Without Each File

| File / Method | Remove it | What breaks |
|---|---|---|
| `JwtUtil` | No token generation or validation | Login returns nothing useful, requests can't be verified |
| `JwtUtil.getSigningKey()` | Can't convert secret to usable key | Every token operation crashes |
| `JwtUtil.generateToken()` | No token issued on login | Client has nothing to send in requests |
| `JwtUtil.extractUsername()` | Can't read who the token belongs to | Filter can't identify user, all requests 401 |
| `JwtUtil.isTokenValid()` | Expired and forged tokens accepted | Security completely broken |
| `UserDetailService` | Spring can't find users in your DB | Login always fails, requests always 401 |
| `JwtAuthFilter` | No token validation on any request | SecurityContext always empty, all protected routes 401 |
| `OncePerRequestFilter` | Filter could run twice | Potential infinite loops on errors, double authentication |
| `SecurityConfig` | Spring uses defaults | Random password, everything blocked or everything open |
| `SecurityConfig.permitAll()` | /auth routes protected | Register and login return 401, nobody can ever login |
| `SecurityConfig.STATELESS` | Spring creates HTTP sessions | Stateful behaviour, JWT loses its stateless benefit |
| `BCryptEncoder @Bean` | Spring uses wrong/no encoder | Login password comparison always fails |
| `AuthenticationManager @Bean` | AuthController can't inject it | Login endpoint crashes on startup |
| `AuthController` | No public register/login | Nobody can ever get a token |
| `3-param constructor` | authenticated = false | SecurityContext filled but Spring still blocks → 401 |
| `SecurityContextHolder.setAuthentication()` | User never identified | Spring blocks every protected request → 401 |
