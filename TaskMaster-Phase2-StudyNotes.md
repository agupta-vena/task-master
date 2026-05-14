# TaskMaster — Phase 2 Study Notes
> Spring Security · JWT · BCrypt · Filters · UserDetailsService · AuthController

---

## 1. What We Built in Phase 2

Locked down the entire API with JWT authentication. Every request now requires a valid token except `/auth/register` and `/auth/login`.

| File | Package | What It Does |
|---|---|---|
| `JwtUtil.java` | `security` | Creates and validates JWT tokens |
| `UserDetailService.java` | `security` | Tells Spring how to load users from your DB |
| `JwtAuthFilter.java` | `security` | Intercepts every request, reads and validates the token |
| `SecurityConfig.java` | `security` | Defines all security rules, registers the filter |
| `AuthController.java` | `controller` | Public register + login endpoints |
| `LoginRequest.java` | `dto/request` | Username + password for login |
| `AuthResponse.java` | `dto/response` | Token + username returned after login |

---

## 2. How JWT Works

JWT = 3 parts separated by dots:

```
eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhbnVyYWcifQ.SflKxwRJSMeKKF2QT4fwpM
      HEADER                    PAYLOAD              SIGNATURE
```

- **Header** — algorithm used (`HS256`)
- **Payload** — the data inside, called claims (`username`, `role`, `expiry`)
- **Signature** — header + payload signed with a secret key — proves it wasn't tampered with

**The full flow:**
```
1. User logs in → server validates credentials
2. Server creates JWT signed with SECRET_KEY → sends to client
3. Client stores token, sends it in every request header
4. Server receives request → validates signature → knows who you are
5. No database lookup needed — everything is in the token
```

---

## 3. The Security Files Explained

### 3.1 `JwtUtil.java` — Token Factory

```java
@Component
public class JwtUtil {

    @Value("${jwt.secret}")
    private String secretKey;

    @Value("${jwt.expiration}")
    private long expiration;
}
```

**`@Component`** — marks it as a Spring bean. Not a service or repository — just a utility class. `@Value` only works on Spring-managed beans, so this annotation is required.

**`@Value("${jwt.secret}")`** — reads the value from `application.properties`. Without `@Component`, Spring never injects this and it stays null.

#### `getSigningKey()` — The Secret Key
```java
private SecretKey getSigningKey() {
    byte[] keyBytes = Decoders.BASE64.decode(secretKey);
    return Keys.hmacShaKeyFor(keyBytes);
}
```
The JWT secret in `application.properties` is a Base64 encoded string. You can't use it directly — it needs to be converted into a cryptographic `SecretKey` object.

- `Decoders.BASE64.decode(secretKey)` — converts Base64 string into raw bytes
- `Keys.hmacShaKeyFor(keyBytes)` — wraps bytes into a `SecretKey` using HMAC-SHA algorithm

Think of this key as a **physical stamp**. You use it to stamp (sign) every token, and later verify the stamp is genuine.

#### `generateToken()` — Creating a Token
```java
String generateToken(String username) {
    return Jwts.builder()
            .subject(username)       // WHO this token belongs to
            .issuedAt(new Date())    // WHEN it was created
            .expiration(new Date(System.currentTimeMillis() + expiration)) // WHEN it expires
            .signWith(getSigningKey()) // STAMP it with secret key
            .compact();              // build into a String
}
```

- `.subject(username)` — stores the username inside the token. This is how we know WHO is making the request later
- `.issuedAt(new Date())` — timestamp of creation
- `.expiration(...)` — `System.currentTimeMillis()` is right now in milliseconds. Add `expiration` (86400000ms = 24 hours)
- `.signWith(getSigningKey())` — signs the token. Nobody can fake this without the secret key
- `.compact()` — converts everything into the final `eyJhbGci...` string

#### `extractUsername()` — Reading the Token
```java
String extractUsername(String token) {
    return Jwts.parser()
            .verifyWith(getSigningKey())   // verify signature
            .build()
            .parseSignedClaims(token)      // decode and verify
            .getPayload()                  // get the claims
            .getSubject();                 // get the username
}
```
This is the reverse of `generateToken()`. A request comes in with a token — you need to know WHO it belongs to. `.verifyWith()` uses the same secret key — if someone tampered with the token, this throws an exception immediately.

#### `isTokenExpired()` — Checking Expiry
```java
private boolean isTokenExpired(String token) {
    return Jwts.parser()
            .verifyWith(getSigningKey())
            .build()
            .parseSignedClaims(token)
            .getPayload()
            .getExpiration()     // get the expiry date
            .before(new Date()); // is expiry date before right now?
}
```

#### `isTokenValid()` — The Final Check
```java
boolean isTokenValid(String token, String username) {
    return extractUsername(token).equals(username) && !isTokenExpired(token);
}
```
Two conditions must BOTH be true:
1. Username in the token matches the user loaded from the database
2. Token hasn't expired yet

---

### 3.2 `UserDetailService.java` — Bridge Between Spring and Your DB

```java
@Component
@RequiredArgsConstructor
public class UserDetailService implements UserDetailsService {

    private final UserRepository userRepository;

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + username));

        return org.springframework.security.core.userdetails.User
                .withUsername(user.getUsername())
                .password(user.getPassword())
                .roles(user.getRole().name())
                .build();
    }
}
```

**Why do we need this?**

Spring Security doesn't know about your `User` entity or `UserRepository`. It has its own interface `UserDetailsService` with one method — `loadUserByUsername()`. You implement this to tell Spring: *"when you need to find a user, here's how to do it in MY database."*

Before we created this, the console said:
```
Global AuthenticationManager configured with UserDetailsService bean 
with name inMemoryUserDetailsManager
```
After creating it:
```
Global AuthenticationManager configured with UserDetailsService bean 
with name userDetailService
```
Spring is now using YOUR database instead of its default in-memory store.

**Why return Spring's `User` object, not your entity?**

Spring Security only understands its own `UserDetails` interface. Your `User` entity is JPA — Spring Security doesn't know how to read it. You convert it to Spring's own `User` object which implements `UserDetails`.

---

### 3.3 `JwtAuthFilter.java` — The Gatekeeper

```java
@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final UserDetailService userDetailService;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);
        String username = jwtUtil.extractUsername(token);

        if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            UserDetails userDetails = userDetailService.loadUserByUsername(username);

            if (jwtUtil.isTokenValid(token, username)) {
                UsernamePasswordAuthenticationToken authToken =
                        new UsernamePasswordAuthenticationToken(
                                userDetails, null, userDetails.getAuthorities()
                        );
                authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }

        filterChain.doFilter(request, response);
    }
}
```

**Why `extends OncePerRequestFilter`?**

It guarantees this filter runs exactly once per request — not multiple times if requests are forwarded internally.

**Step by step what happens:**

```
Request arrives
      ↓
Read "Authorization" header
      ↓
No header or doesn't start with "Bearer "?
→ Skip (filterChain.doFilter) → Spring Security blocks unauthenticated → 401
      ↓
Extract token (remove "Bearer " — 7 characters)
      ↓
Extract username from token using JwtUtil
      ↓
Username not null AND not already authenticated?
      ↓
Load user from DB using UserDetailService
      ↓
Token valid?
→ Yes → Set authentication in SecurityContextHolder → request continues to controller ✅
→ No  → SecurityContext stays empty → Spring Security blocks → 401
      ↓
filterChain.doFilter() — always called, continues the chain
```

**What is `SecurityContextHolder`?**

Spring's way of knowing who is making the current request. Think of it as a box holding the current user's identity for the duration of the request. Once you set authentication in it, Spring knows the user is logged in and allows the request through.

**Why check `SecurityContextHolder.getContext().getAuthentication() == null`?**

To avoid re-authenticating on every call if authentication was already set earlier in the filter chain. Defensive programming.

---

### 3.4 `SecurityConfig.java` — The Rules

```java
@Configuration
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter;
    private final UserDetailService userDetailService;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/auth/**").permitAll()
                        .requestMatchers("/h2-console/**").permitAll()
                        .anyRequest().authenticated()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) ->
                                response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Unauthorized"))
                )
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    public BCryptPasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}
```

**`@Configuration`** — tells Spring this class contains `@Bean` definitions.

**`@EnableMethodSecurity`** — enables `@PreAuthorize` on methods (used later for role-based access).

**`SecurityFilterChain` bean — line by line:**

- `.csrf(csrf -> csrf.disable())` — disables CSRF protection. CSRF attacks target browser-based sessions. We use stateless JWT so CSRF doesn't apply.
- `.requestMatchers("/auth/**").permitAll()` — register and login are public, no token needed
- `.requestMatchers("/h2-console/**").permitAll()` — H2 browser console is public
- `.anyRequest().authenticated()` — everything else requires a valid token
- `.exceptionHandling(...)` — ensures no token returns `401 Unauthorized`, not `403 Forbidden`
- `.sessionCreationPolicy(STATELESS)` — Spring won't create HTTP sessions. Every request is independent, authenticated only via JWT
- `.addFilterBefore(jwtAuthFilter, ...)` — registers your filter to run BEFORE Spring's default auth filter

**`BCryptPasswordEncoder` bean:**

BCrypt is a one-way hashing algorithm. You hash a password before saving — you can never reverse it back to plain text. When the user logs in, you hash what they typed and compare it to the stored hash.

```
"pass123" → BCrypt → "$2a$10$xK9mQ..." (stored in DB)
Login attempt "pass123" → BCrypt → "$2a$10$xK9mQ..." → matches ✅
Login attempt "wrong"   → BCrypt → "$2a$10$zZ3p..." → no match ❌
```

**`AuthenticationManager` bean:**

Spring's built-in component that handles the actual authentication — takes username + password, loads the user, compares hashed passwords. You expose it as a bean so `AuthController` can inject and use it.

---

### 3.5 `AuthController.java` — Register & Login

```java
@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final JwtUtil jwtUtil;
    private final UserService userService;
    private final BCryptPasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;

    @PostMapping("/register")
    public ResponseEntity<UserResponse> registerUser(@RequestBody CreateUserRequest request) {
        request.setPassword(passwordEncoder.encode(request.getPassword()));
        return ResponseEntity.status(201).body(userService.createUser(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> loginUser(@RequestBody LoginRequest request) {
        authenticationManager.authenticate(
            new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword())
        );
        AuthResponse response = new AuthResponse();
        response.setToken(jwtUtil.generateToken(request.getUsername()));
        response.setUsername(request.getUsername());
        return ResponseEntity.ok(response);
    }
}
```

**Register flow:**
```
1. Receive CreateUserRequest with plain text password
2. Hash password: passwordEncoder.encode("pass123") → "$2a$10$..."
3. Set hashed password back on request
4. Save user to DB with hashed password
5. Return UserResponse (no password in response)
```

**Why set password back on request?**
`encode()` doesn't modify anything — it just returns a new string. If you don't set it back, the plain text password gets saved to the DB.

**Login flow:**
```
1. Receive LoginRequest (username + password)
2. authenticationManager.authenticate() →
   - calls UserDetailService.loadUserByUsername()
   - compares hashed passwords
   - throws BadCredentialsException if wrong
3. If valid → generate JWT token
4. Return AuthResponse with token + username
```

---

## 4. Theory Questions

### 401 vs 403 — What's the difference?

| Status | Meaning | When |
|---|---|---|
| `401 Unauthorized` | "I don't know who you are" | No token or invalid token |
| `403 Forbidden` | "I know who you are but you can't access this" | Valid token but wrong role/permission |

Spring Security 6 defaults to `403` for missing credentials — we fixed this by adding `.exceptionHandling()` with a custom `authenticationEntryPoint` that explicitly sends `401`.

### Why STATELESS session management?

Traditional web apps store session state on the server — Spring remembers you're logged in between requests. With JWT, the token itself contains the identity. The server is stateless — it doesn't remember anything between requests. Every request is independently authenticated via the token.

### Why does JwtAuthFilter extend OncePerRequestFilter?

A standard `Filter` can run multiple times if a request is forwarded internally (e.g. error handling redirects). `OncePerRequestFilter` guarantees it runs exactly once per request — no duplicate authentication.

### Why are JwtUtil, JwtAuthFilter, UserDetailService all in the same package?

Classes in the same package don't need to import each other — they can see each other directly. Since all security classes work closely together, keeping them in the `security` package reduces import clutter and makes the security layer self-contained.

### What is the SecurityContext?

Spring's thread-local storage for the current user's identity. Each HTTP request runs in its own thread. `SecurityContextHolder` stores the `Authentication` object for that thread. Once you set it in `JwtAuthFilter`, every part of the app (controllers, services) can read the current user from it.

---

## 5. The Full Phase 2 Request Flow

```
Request: GET /api/users
Headers: Authorization: Bearer eyJhbGci...
         ↓
JwtAuthFilter.doFilterInternal()
  → reads "Authorization" header
  → extracts token: "eyJhbGci..."
  → jwtUtil.extractUsername(token) → "anurag"
  → userDetailService.loadUserByUsername("anurag") → UserDetails
  → jwtUtil.isTokenValid(token, "anurag") → true
  → SecurityContextHolder.setAuthentication(authToken)
         ↓
Spring Security checks SecurityContext → authenticated ✅
         ↓
UserController.getAllUsers()
         ↓
200 OK + List<UserResponse>
```

---

## 6. application.properties additions for Phase 2

```properties
# JWT Configuration
jwt.secret=404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970
jwt.expiration=86400000
```

- `jwt.secret` — 64 hex characters = 256 bits — minimum for HS256 algorithm. In production, store in environment variables, never hardcode.
- `jwt.expiration` — `86400000` milliseconds = 24 hours

---

## 7. What's Next — Phase 3

Split the monolith into independent microservices:
- `user-service` — register, login, JWT, profile
- `project-service` — projects and members
- `task-service` — tasks, assignments, status
- `notification-service` — alerts on task assignment
- `eureka-server` — service registry
- `api-gateway` — single entry point for all traffic
- `@FeignClient` — call another microservice like a local method
- `docker-compose.yml` — spin up everything with one command
