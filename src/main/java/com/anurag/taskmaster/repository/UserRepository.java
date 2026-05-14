package com.anurag.taskmaster.repository;

import com.anurag.taskmaster.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    User findByEmail(String email);
    Optional<User> findByUsername(String username);
    Boolean existsByEmail(String email);

}
